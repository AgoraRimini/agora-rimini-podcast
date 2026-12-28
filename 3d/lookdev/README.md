# Agorà 3D — direzione artistica, fase 1
Quattro anteprime effettivamente renderizzate da Three.js r160, in risoluzione 1600×900 (16:9). Il visualizzatore permette di cambiare ambiente e orbitare attorno all'inquadratura. Non è ancora una versione giocabile: la navigazione e le funzioni del prototipo originale su /3d/ restano inalterate. Nessun aggiornamento al branch main.

Avvio: estrarre il pacchetto, doppio clic su AVVIA.cmd (Node.js già installato) oppure node serve.cjs. Visitare http://127.0.0.1:4174. 

Materiali: [Poly Haven](https://polyhaven.com) (CC0), acquisiti tramite API ufficiale. Paving: cobblestone_floor_02; Plaster: yellow_plaster, plaster_stone_wall_01; Brick: brick_wall_02; stone: coral_stone_wall; roof: clay_roof_tiles; floor: wood_floor; aged wood: worn_planks. HDRI pretville_street. Modello potted_plant_02, se disponibile. Figura Jordan: Innerscene, da MakeHuman CC0, modello umano riggato, se disponibile; l'eventuale figura di fallback è solo un segnaposto. Il report identifica cosa è stato realmente caricato. Le immagini dei cataloghi vengono prese dagli archivi pubblicati dall'utente, esclusivamente le copertine (non audio).

PBR: mappe fotografiche colore, normali GL, roughness/AO o ARM ai 1k/2k, displacement della pavimentazione se disponibile; PCF, SSAO, HDRI, ACES, bloom limitato e luci di scena. Niente acqua dinamica o fontana. Le ottimizzazioni KTX2/Meshopt/Draco, avatar giocabile con transizioni e prestazioni misurate su hardware fisico sono demandate alla fase successiva dopo approvazione visiva. 
