# Pit Boss

Grills et fumoirs à pellets Pit Boss : température, consigne, sondes, allumage. L'intégration parle au grill **directement sur votre réseau local** : ni compte, ni cloud.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Pit Boss** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Votre grill doit être un modèle WiFi dont l'interface HTTP est activée (`http.enable`) ; les modèles au firmware ESP-IDF 16.x n'ont pas de serveur HTTP et les grills protégés par mot de passe ne sont pas encore pris en charge. Donnez au grill une adresse IP fixe dans votre box.

| Champ                           | Rôle                                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------------- |
| Adresse du grill                | Adresse IP (ou nom d'hôte) du grill                                                                |
| Unité de température            | Unité des valeurs dans Gladys (les mesures sont converties si le panneau du grill utilise l'autre) |
| Autoriser l'allumage à distance | Désactivé par défaut : allumer le grill démarre un feu, n'activez que si vous acceptez ce risque   |
| Intervalle de rafraîchissement  | Secondes entre deux lectures (60 minimum)                                                          |

Enregistrez, puis utilisez **Tester la connexion**. Dans l'onglet Découverte, ajoutez le grill : il est identifié par l'identifiant matériel qu'il annonce, changer son adresse IP ne crée donc pas un nouvel appareil.

## Utilisation

L'appareil expose la température du grill, la consigne (modifiable), les deux sondes de viande (si branchées), l'interrupteur (l'extinction fonctionne toujours ; l'allumage demande _Autoriser l'allumage à distance_), et les alertes _Plus de pellets_ et _Erreur_.

La consigne est arrondie à 5 degrés et bornée à la plage des cartes de contrôle ; la carte ignore les valeurs qu'elle ne connaît pas.

## Scènes et tableaux de bord

**Déclencheurs** : _Grill allumé ou éteint_ (filtre sur le nouvel état), _Erreur du grill_ (filtre sur le type : plus de pellets, ventilateur, allumeur, vis sans fin, trop chaud), _Cible de la sonde atteinte_ (la sonde 1 a atteint la cible réglée sur le grill). Chacun se déclenche une fois par transition.

**Actions** : _Régler la température du grill_, _Éteindre le grill_, _Allumer le grill_ (échoue si l'allumage à distance n'est pas autorisé), _Rafraîchir le grill maintenant_.

**Widget** _Grill Pit Boss_ : températures en direct du grill, de la consigne et des sondes, état, alertes, et bouton d'extinction tant que le grill est allumé.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-pit-boss/issues).
