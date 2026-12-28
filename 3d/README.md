# Agorà 3D — primo prototipo sperimentale

Il branch `agora-3d` è isolato da `main` e non pubblica su GitHub Pages.

## Anteprima
Scaricare il pacchetto **Agora-3D-anteprima** dalla sezione Artifacts del workflow Test isolato Agorà 3D. Estrarlo, quindi avviare `AVVIA.cmd` (Windows, richiede Node.js già installato) oppure `node serve.cjs` e aprire http://127.0.0.1:4173/3d/ . La geometria e Three.js sono inclusi nel pacchetto. I cataloghi sono letti dal sito live; se il browser locale non permette la richiesta, puntate e articoli usano la copia nella build. Il catalogo musicale richiede connessione. 
In una copia completa del repository, servire la radice con un server HTTP e visitare /3d/. La versione sorgente carica Three.js 0.160.1 dal CDN.

## Controlli
- Desktop: frecce o WASD, E/Invio quando vicini a un ingresso, Escape per tornare in piazza.
- Mobile: joystick virtuale e pulsante Entra. Landscape 16:9.
- Click diretto sui tre edifici o sui pulsanti di navigazione per saltare subito agli interni.
- Studio con catalogo ricercabile, filtri stagionali per annata (settembre–agosto), speciali, interviste, player ufficiale Spreaker.
- Dischi: catalogo musicale live, player HTML audio. Edicola: ricerca per categoria/autore e link ai testi completi.

## Limiti del primo test
Architettura e avatar originali stilizzati creati proceduralmente (non scansioni di Rimini). Materiali texture e bump procedurali, ombre PCF, SSAO desktop, contatti AO e foschia luminosa approssimata; mobile usa una qualità più leggera. Interi articoli, CMS, dettagli, trailer, contatti, download app e altre funzioni restano sul sito classico, raggiungibile in ogni momento. Il CMS e tutti i workflow di produzione rimangono invariati. Il test CI usa i JSON reali del repository e una risposta musicale simulata per testare l'interfaccia, non prova lo streaming reale. Nessuna modifica al sito pubblico.


