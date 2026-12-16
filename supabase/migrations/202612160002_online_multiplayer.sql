alter table public.matches add column if not exists join_code text unique;
drop policy if exists "Players update their matches" on public.matches;

create or replace function public.create_online_match()
returns jsonb language plpgsql security definer set search_path = public as $$
declare m public.matches; code text;
begin
  if auth.uid() is null then raise exception 'Cal iniciar sessió per crear una sala.'; end if;
  code := upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 6));
  insert into public.matches(status, host_id, join_code, state)
  values ('waiting', auth.uid(), code, jsonb_build_object('phase','waiting')) returning * into m;
  return to_jsonb(m);
end; $$;

create or replace function public.join_online_match(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare m public.matches; host_cards text[]; host_deck text[]; guest_cards text[]; guest_deck text[]; s jsonb;
begin
  if auth.uid() is null then raise exception 'Cal iniciar sessió per unir-te a una sala.'; end if;
  select * into m from public.matches where join_code=upper(trim(p_code)) and status='waiting' and host_id<>auth.uid() for update;
  if m.id is null then raise exception 'No hi ha cap sala oberta amb aquest codi.'; end if;
  select array_agg('HG-'||lpad(i::text,3,'0') order by i) into host_cards from generate_series(1,5) i;
  select array_agg('HG-'||lpad(i::text,3,'0') order by i) into host_deck from generate_series(6,30) i;
  select array_agg('HG-'||lpad(i::text,3,'0') order by i) into guest_cards from generate_series(31,35) i;
  select array_agg('HG-'||lpad(i::text,3,'0') order by i) into guest_deck from generate_series(36,60) i;
  s:=jsonb_build_object('phase','ready','turn',1,'active_player',m.host_id::text,
    'hp',jsonb_build_object(m.host_id::text,30,auth.uid()::text,30),
    'shield',jsonb_build_object(m.host_id::text,0,auth.uid()::text,0),
    'hands',jsonb_build_object(m.host_id::text,to_jsonb(host_cards),auth.uid()::text,to_jsonb(guest_cards)),
    'decks',jsonb_build_object(m.host_id::text,to_jsonb(host_deck),auth.uid()::text,to_jsonb(guest_deck)),
    'log',jsonb_build_array('Dos operadors connectats. Duel preparat.'));
  update public.matches set guest_id=auth.uid(),status='active',state=s where id=m.id returning * into m;
  return to_jsonb(m);
end; $$;

create or replace function public.start_online_match(p_match_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare m public.matches;
begin
  update public.matches set state=jsonb_set(state,'{phase}','"playing"'::jsonb,true)
  where id=p_match_id and host_id=auth.uid() and guest_id is not null and state->>'phase'='ready' returning * into m;
  if m.id is null then raise exception 'La sala no està preparada per començar.'; end if;
  return to_jsonb(m);
end; $$;

create or replace function public.play_online_card(p_match_id uuid, p_card_id text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  m public.matches; s jsonb; me text; foe text; hands jsonb; decks jsonb; hand text[]; deck text[];
  n integer; local_n integer; attack integer; damage integer:=0; absorbed integer; effect_n integer; my_hp integer; foe_hp integer;
  my_shield integer; foe_shield integer; log_entry text; winner text;
begin
  select * into m from public.matches where id=p_match_id for update;
  if m.id is null or auth.uid() is null or auth.uid() not in (m.host_id,m.guest_id) then raise exception 'No tens accés a aquesta partida.'; end if;
  s:=m.state;
  if s->>'phase'<>'playing' then raise exception 'La partida no està en joc.'; end if;
  me:=auth.uid()::text; foe:=case when auth.uid()=m.host_id then m.guest_id::text else m.host_id::text end;
  if s->>'active_player'<>me then raise exception 'És el torn de l’altre operador.'; end if;
  if p_card_id !~ '^HG-[0-9]{3}$' then raise exception 'Identificador de carta no vàlid.'; end if;
  n:=substring(p_card_id from 4)::integer; if n<1 or n>120 then raise exception 'Carta desconeguda.'; end if;
  select array_agg(value order by ordinality) into hand from jsonb_array_elements_text(s->'hands'->me) with ordinality;
  if hand is null or not p_card_id=any(hand) then raise exception 'Aquesta carta no és a la teva mà.'; end if;
  local_n:=(n-1)%30; effect_n:=local_n%4;
  attack:=case when local_n%5=4 then 0 else 2+((local_n*3+n-1)%7) end;
  if local_n%5=4 then damage:=case when effect_n=1 then 2 else 0 end; else damage:=attack; end if;
  select coalesce((s->'hp'->>me)::integer,30),coalesce((s->'hp'->>foe)::integer,30),
         coalesce((s->'shield'->>me)::integer,0),coalesce((s->'shield'->>foe)::integer,0)
    into my_hp,foe_hp,my_shield,foe_shield;
  if effect_n=2 then my_shield:=my_shield+2; end if;
  if effect_n=3 then my_hp:=least(30,my_hp+2); end if;
  if damage>0 then
    absorbed:=least(foe_shield,damage); damage:=damage-absorbed; foe_shield:=foe_shield-absorbed;
    foe_hp:=greatest(0,foe_hp-damage);
  end if;
  hands:=s->'hands'; decks:=s->'decks';
  hand:=array_remove(hand,p_card_id);
  select array_agg(value order by ordinality) into deck from jsonb_array_elements_text(decks->me) with ordinality;
  if deck is not null and cardinality(deck)>0 then hand:=array_append(hand,deck[1]); deck:=deck[2:]; end if;
  if effect_n=0 and deck is not null and cardinality(deck)>0 then hand:=array_append(hand,deck[1]); deck:=deck[2:]; end if;
  hands:=jsonb_set(hands,array[me],to_jsonb(coalesce(hand,array[]::text[])),true);
  decks:=jsonb_set(decks,array[me],to_jsonb(coalesce(deck,array[]::text[])),true);
  s:=jsonb_set(s,'{hands}',hands,true); s:=jsonb_set(s,'{decks}',decks,true);
  s:=jsonb_set(s,array['hp',me],to_jsonb(my_hp),true); s:=jsonb_set(s,array['hp',foe],to_jsonb(foe_hp),true);
  s:=jsonb_set(s,array['shield',me],to_jsonb(my_shield),true); s:=jsonb_set(s,array['shield',foe],to_jsonb(foe_shield),true);
  if foe_hp=0 then s:=jsonb_set(s,'{phase}','"finished"'::jsonb,true); s:=jsonb_set(s,'{winner}',to_jsonb(me),true); end if;
  log_entry:=p_card_id||' · '||case when damage>0 then 'atac: '||damage||' de dany' when effect_n=2 then 'escut +2' when effect_n=3 then 'nucli reparat +2' when effect_n=0 then 'carta robada' else 'protocol activat' end;
  s:=jsonb_set(s,'{log}',coalesce(s->'log','[]'::jsonb)||jsonb_build_array(log_entry),true);
  s:=jsonb_set(s,'{turn}',to_jsonb(coalesce((s->>'turn')::integer,1)+1),true);
  if s->>'phase'='playing' then s:=jsonb_set(s,'{active_player}',to_jsonb(foe),true); end if;
  update public.matches set state=s where id=m.id returning * into m;
  return to_jsonb(m);
end; $$;

revoke all on function public.create_online_match() from public, anon;
revoke all on function public.join_online_match(text) from public, anon;
revoke all on function public.start_online_match(uuid) from public, anon;
revoke all on function public.play_online_card(uuid,text) from public, anon;
grant execute on function public.create_online_match() to authenticated;
grant execute on function public.join_online_match(text) to authenticated;
grant execute on function public.start_online_match(uuid) to authenticated;
grant execute on function public.play_online_card(uuid,text) to authenticated;
grant select on public.matches to authenticated;

do $$ begin alter publication supabase_realtime add table public.matches; exception when duplicate_object then null; end $$;
