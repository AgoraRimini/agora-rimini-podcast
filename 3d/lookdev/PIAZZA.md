# Agorà Rimini — Piazza V5 interattiva (prototipo)

Estrai tutti i file dello ZIP e apri AVVIA.cmd oppure index.html: non servono Internet, Node.js o WebGL. Fondale ortografico 4K, inquadratura fissa e solo zoom 100–300%.

- Clicca/tocca il pavimento per raggiungerlo. WASD e frecce controllano direttamente il visitatore.
- Clicca le insegne vere o i tre pulsanti per camminare verso gli ingressi. I contenuti restano invariati: l'apertura degli interni non è ancora implementata.
- Un modello articolato originale viene prerenderizzato in 8 direzioni, 8 pose di camminata più idle. Profondità per ogni pixel e matrice ortografica permettono di nascondere la figura dietro elementi della scena. Ombra di contatto e ombra direzionale dinamiche. Collisioni in coordinate del mondo, raggio .24 m, percorso A* con verifica continua dei segmenti.
- Insegne con geometrie, pannelli usurati, cornici metalliche e fissaggi. Ambientazione V4 preservata; rimossi i due pedoni statici per evitare doppioni.

Anteprima grafica/funzionale sul solo branch agora-3d. Nessun deploy pubblico.