# HACKERS: GUERRA DIGITAL

Joc de cartes tàctic cyberpunk en català: combat local contra IA, 120 cartes de quatre faccions, constructor de baralles, col·lecció persistent al navegador, interfícies de campanya i supervivència, i esquema inicial de Supabase.

## Executar a Windows

Instal·la Node.js 20 o superior. Descomprimeix el ZIP, obre PowerShell a la carpeta `hackers-guerra-digital` i executa:

```powershell
npm install
npm run dev
```

Obre `http://localhost:5173`. Per verificar i generar la versió de producció:

```powershell
npm test
npm run build
npm run preview
```

## Què està implementat

- **Duel local vs. IA:** energia per torn, nuclis amb 30 punts, unitats, protocols amb efectes, atacs automàtics de combat i condicions de victòria/derrota.
- **120 cartes:** 30 per facció (Phantom, Nexus, Onyx i Viridian), amb noms, costos, estadístiques, raresa i efectes.
- **Col·lecció i constructor:** el progrés es desa a `localStorage`. La col·lecció comença amb 20 cartes i l'editor permet desar baralles de 20–40 cartes.
- **Campanya i supervivència:** pantalles, missions i entrada a combats locals. La progressió narrativa entre missions, recompenses i generació d'onades roguelike encara no està connectada al motor.
- **Multijugador:** el codi de sales, autenticació anònima, sincronització realtime i duel online ja hi és. No estarà connectat al domini fins que creïs el projecte Supabase, apliquis les migracions i afegeixis les variables d'entorn a Vercel.

## Activar multijugador online (requereix projecte Supabase)

El mode online ara inclou accés anònim, sales amb codi, espera d'oponent per Realtime i un duel per torns amb les 120 cartes. El codi de joc i validació de torns corre a funcions SQL `security definer`; el client no pot actualitzar directament l'estat de la partida.

1. Crea un projecte a [Supabase](https://supabase.com/dashboard). A **Authentication → Sign In / Providers**, activa **Anonymous sign-ins**.
2. Des de la carpeta del projecte, aplica les migracions amb Supabase CLI: `npx supabase login`, `npx supabase link --project-ref EL_TEU_PROJECT_REF` i `npx supabase db push`. També pots executar, en ordre, els dos fitxers SQL de `supabase/migrations` a l'SQL Editor.
3. Copia `.env.example` a `.env.local` i posa-hi **Project URL** i la clau pública **anon** (`sb_publishable_...` o `anon`). No posis mai la clau `service_role` o `secret` al client.
4. Reinicia `npm run dev`. Ves a **Xarxa online**, crea una sala i comparteix el codi. L'oponent obre el mateix lloc, entra amb el codi i l'amfitrió inicia el duel.
5. Per publicar amb el backend, afegeix `VITE_SUPABASE_URL` i `VITE_SUPABASE_ANON_KEY` a **Vercel → Project → Settings → Environment Variables** per a Production, després fes un redeploy.

Si no hi ha variables, el joc les mostra com a falta de configuració; això és esperat fins que es creï el projecte Supabase. No comparteixis claus secretes al xat ni les posis al client.

## Pujar a GitHub

Crea un repositori buit a GitHub i substitueix `EL_TEU_USUARI` pel teu compte:

```powershell
git init
git add .
git commit -m "Initial release - Hackers Guerra Digital"
git branch -M main
git remote add origin https://github.com/EL_TEU_USUARI/hackers-guerra-digital.git
git push -u origin main
```

## Desplegar a Vercel

Importa el repositori al tauler Vercel (framework Vite, build `npm run build`, output `dist`) i afegeix `hack-wars.vercel.app` a **Settings → Domains**. Alternativament:

```powershell
npm install -g vercel
vercel login
vercel
vercel --prod
```

El domini només s'assignarà si està disponible i el teu compte de Vercel en controla la configuració. Afegeix `VITE_SUPABASE_URL` i `VITE_SUPABASE_ANON_KEY` al projecte Vercel quan el backend estigui creat.
