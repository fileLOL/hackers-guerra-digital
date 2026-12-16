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
- **Multijugador:** no està operatiu. Hi ha dependència de Supabase, exemple d'entorn i migració inicial per perfils/partides. Encara cal crear el projecte i credencials, auth, matchmaking, sincronització realtime i validació autoritativa al servidor.

## Preparar Supabase (per al multijugador)

1. Crea un projecte a Supabase i copia'n la URL i clau pública `anon` a `.env.local` (a partir de `.env.example`). No posis mai una clau `service_role` al client.
2. Aplica `supabase/migrations/202612160001_init.sql` amb Supabase CLI o l'editor SQL.
3. Implementa inici de sessió, cues de matchmaking, canal realtime, validació de torns i efectes al servidor i reconnexió. L'esquema és només scaffolding i les polítiques inicials no són un backend de joc complet.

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
