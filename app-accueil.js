/* Accueil éditorial et grille : stories de la semaine, tuiles de
   catégories, trending, histoires de marques, identité, paire du jour,
   descriptions du bot, cartes et grille de résultats. Chargé avant
   app.js, qui porte l'état, les filtres et le démarrage. */
/* =====================================================================
   Éditorial : stories de la semaine, tuiles de catégories, trending et
   histoires des marques. Aucune donnée inventée côté prix : tout vient de
   data/promos.json. Les textes d'histoire sont des repères de culture
   streetwear, rattachés à la marque quand on la connaît, sinon au type.
   ===================================================================== */
var STORIES=[
{img:"img/story-vente.jpg",tag:"Remises",t:"Les plus fortes baisses du jour",p:"Les cinq boutiques soldent une partie du stock. Sneakers, doudounes, hoodies : on a trié les remises qui tiennent vraiment debout, pas les prix barrés de façade.",cta:"Voir les plus grosses remises",f:{r:50}},
{img:"img/story-rue.jpg",tag:"Sneakers",t:"La paire qui fait le look",p:"Une silhouette, une semelle, et tout le reste suit. Les runners et les basses sont descendues sous les 100 € chez plusieurs boutiques — de quoi changer de paire sans pleurer.",cta:"Voir les sneakers en promo",f:{cat:"chau",type:"sneaker",r:20}},
{img:"img/story-basket.jpg",tag:"Basket & ciné",t:"Du parquet à la rue",p:"Jordan a fait d’une chaussure de basket un objet de cinéma. Les rééditions sont là, et certaines ne resteront pas longtemps à ce prix.",cta:"Le vestiaire Jordan",f:{q:"jordan"}},
{img:"img/story-anime.jpg",tag:"Manga & néon",t:"Tokyo dans tes pieds",p:"Les runners japonaises ont la cote dans les mangas et les clips. Gel, mesh, coloris gris : la paire parfaite pour les journées où tu ne veux pas choisir.",cta:"Explorer le Japon",f:{q:"asics"}},
{img:"img/story-skate.jpg",tag:"Skate",t:"Le béton n’est pas mort",p:"Planches, casquettes et bas larges : le skate garde son vocabulaire. Les promos sont discrètes, mais les pièces solides valent le détour.",cta:"Voir le skate",f:{type:"skate"}}
];
var TILES=[
["chau","sneaker","Sneakers"],
["vet","veste","Vestes"],
["vet","manteau","Manteaux"],
["vet","pantalon","Pantalons"],
["tee","tshirt","T-shirts"],
["vet","sweat","Sweats"],
["vet","chemise","Chemises"],
["acc","sac","Sacs"],
["acc","couvre-chef","Casquettes"],
["chau","botte","Bottes"]
];
var HISTOIRES={
"nike":{w:"Nike n’est pas née dans un bureau mais sur une piste d’athlétisme, à Eugene, avec un coach qui voulait de meilleures chaussures pour ses coureurs.",who:"Phil Knight et Bill Bowerman, 1964. La virgule arrive en 1971, dessinée par Carolyn Davidson.",what:"Basket, running, skate, cinéma : une Air Max se raconte autant par sa bulle visible que par les clips rap des années 2000.",t:[[1964,"Blue Ribbon"],[1972,"Cortez"],[1987,"Air Max 1"]],q:"« Just do it » n’a jamais été une promesse de victoire : juste un ordre de se lever.",m:"Running & culture"},
"jordan":{w:"Une marque créée pour un joueur qui n’avait pas le droit de porter ses propres couleurs en NBA. La polémique a fait le reste.",who:"Nike et Michael Jordan, 1984. Tinker Hatfield signe ensuite une grande partie des silhouettes qui comptent.",what:"Basket, skate, manga : la Air Jordan 1 est devenue une toile blanche pour les collabs, les clips et les terrains extérieurs.",t:[[1984,"Contrat Nike"],[1985,"Air Jordan 1"],[2020,"Rééditions"]],q:"« Interdite par la NBA » : la légende a mieux marché que la chaussure. Les historiens accusent plutôt l’Air Ship.",m:"Basket & rue"},
"adidas":{w:"Trois bandes nées dans une petite ville bavaroise, devenues l’uniforme du hip-hop puis du football.",who:"Adi Dassler, 1949. La famille s’est séparée : Puma est née de l’autre côté de la rivière.",what:"Run-DMC signe avec la marque en 1986 sans porter de logo, juste des Superstar et des lacets sans boucle. Le rap fait le reste.",t:[[1949,"Création"],[1969,"Superstar"],[2022,"Retour Samba"]],q:"« My Adidas » : un groupe de rap a transformé une chaussure de basket en hymne, et la marque a signé.",m:"Hip-hop & terrain"},
"new balance":{w:"Une marque de Boston qui a mis trente ans à devenir cool sans changer de discours : du confort, des largeurs, pas de hype.",who:"Fondée en 1906 sous le nom New Balance Arch Company ; la 990 arrive en 1982, fabriquée aux États-Unis.",what:"Running, dad-shoe assumée, cinéma indé : la 990 et la 1906R sont devenues des pièces de costume pour personnages sérieux.",t:[[1906,"Boston"],[1982,"990"],[2022,"1906R"]],q:"Le gris New Balance n’est pas une couleur, c’est un argument : il va avec tout, même un manteau trop grand.",m:"Running & cinéma"},
"asics":{w:"Asics vient d’un homme qui fabriquait des chaussures de basket dans son salon à Kobe, en 1949.",who:"Kihachiro Onitsuka. Le nom vient de la phrase latine « Anima Sana In Corpore Sano ».",what:"Japon, manga et running : la Gel-Kayano naît en 1993, la Gel-NYC ramène les codes 2000 dans la rue.",t:[[1949,"Kobe"],[1993,"Gel-Kayano"],[2023,"Gel-NYC"]],q:"La semelle Gel était une innovation de course avant d’être un accessoire de style. Personne ne l’a vue venir.",m:"Japon & running"},
"salomon":{w:"Une marque de ski d’Annecy qui a inventé une chaussure de trail, puis l’a vue débarquer dans les looks techwear.",who:"Georges Salomon, 1947, Annecy. Le XT-6 sort en 2013 comme chaussure de trail, puis revient en 2018 dans la gamme Sportstyle.",what:"Randonnée, techno, manga : la silhouette anguleuse plaît aux jeux vidéo et aux clips, sans campagne publicitaire.",t:[[1947,"Annecy"],[2013,"S/LAB XT-6"],[2018,"Sportstyle"]],q:"Personne n’avait prévu qu’une chaussure de trail devienne un signe de reconnaissance en boîte.",m:"Trail & techwear"},
"hoka":{w:"Deux Français installés en Californie voulaient courir plus vite en descente. Ils ont fait des semelles énormes.",who:"Jean-Luc Diard et Nicolas Mermoud, 2009. Le nom vient du maori : « hoka » pour voler, « one one » pour la terre.",what:"Ultra-trail, marche urbaine, uniforme de lycéen américain : la Clifton est devenue une chaussure de tous les jours.",t:[[2009,"Création"],[2014,"Clifton"],[2023,"Bondi en ville"]],q:"La Hoka ressemble à une blague. Puis tu la portes une journée et tu comprends.",m:"Trail & ville"},
"converse":{w:"Une marque de caoutchouc de 1908 devenue la chaussure des salles de basket, puis des groupes de rock.",who:"Marquis Mills Converse. Chuck Taylor, vendeur puis ambassadeur depuis 1922, signe la All Star en 1934.",what:"Punk, grunge, skate, cinéma : la Chuck 70 est sur scène depuis plus longtemps que la plupart des groupes.",t:[[1908,"Création"],[1934,"Signature Chuck"],[2013,"Chuck 70"]],q:"La All Star n’a jamais été une chaussure de performance. C’est une chaussure de scène.",m:"Rock & skate"},
"the north face":{w:"Deux alpinistes de San Francisco voulaient du matériel qui tienne en haute altitude. Le nom vient de la face la plus froide d’une montagne.",who:"Douglas Tompkins, 1966. La Nuptse sort en 1992 et devient une veste de rue dix ans plus tard.",what:"Rap new-yorkais des 90’s, ski, cinéma : la doudoune oversize est devenue un uniforme d’hiver.",t:[[1966,"San Francisco"],[1992,"Nuptse"],[2020,"Retour puffer"]],q:"Une veste d’expédition devenue veste de clip : c’est la meilleure publicité jamais payée par personne.",m:"Montagne & hip-hop"},
"carhartt wip":{w:"Carhartt habille les chantiers américains depuis 1889. La version européenne, WIP, a pris le vêtement de travail et l’a coupé plus près du corps.",who:"Hamilton Carhartt, 1889 ; Work In Progress naît en 1994 à Paris.",what:"Skate, rap, techno : le Detroit Jacket et le pantalon double genou sont devenus des pièces de vestiaire, pas de déguisement.",t:[[1889,"Détroit"],[1994,"WIP"],[2010,"Detroit Jacket"]],q:"La toile est si rigide au début qu’elle tient debout toute seule. C’est exactement le but.",m:"Chantier & skate"},
"dickies":{w:"Un pantalon de travail texan de 1922, devenu le pantalon des skateurs de Los Angeles parce qu’il ne coûtait rien et ne cassait pas.",who:"C.N. Williamson et E.E. Dickie, 1922. Le 874 arrive en 1967.",what:"Skate, rap West Coast, cinéma : le 874 est le pantalon le plus discret du dressing streetwear.",t:[[1922,"Texas"],[1967,"874"],[1990,"Skate"]],q:"Le 874 n’a jamais été pensé pour le style. C’est peut-être pour ça qu’il a traversé cinquante ans.",m:"Skate & travail"},
"puma":{w:"Puma est née d’une brouille de famille : deux frères, une usine, deux marques concurrentes.",who:"Rudolf Dassler, 1948. La Suede sort en 1968, la Speedcat vient du sport automobile.",what:"Basket, hip-hop, F1 : la Mostro et la Speedcat reviennent par les clips et les podiums.",t:[[1948,"Création"],[1968,"Suede"],[2024,"Speedcat"]],q:"Deux frères fâchés ont créé deux empires. La ville de Herzogenaurach en parle encore.",m:"Sport & clips"},
"birkenstock":{w:"Une chaussure orthopédique allemande de 1774 devenue l’objet le plus copié du vestiaire cool.",who:"Famille Birkenstock. L’Arizona date de 1973, le Boston est devenu un incontournable en 2020.",what:"Rock, skate, paparazzi : Kate Moss en chaussettes dans des Birkenstock a suffi à changer la réputation.",t:[[1774,"Allemagne"],[1973,"Arizona"],[2020,"Boston"]],q:"Le confort a mis deux siècles à devenir tendance. Maintenant, tout le monde marche dessus.",m:"Confort & rue"},
"ugg":{w:"Des bottes en peau de mouton portées par les surfeurs californiens pour se réchauffer après l’eau.",who:"Brian Smith, 1978, à Santa Monica. Le nom viendrait de « ugly ».",what:"Surf, paparazzi des années 2000, retour en 2022 : la Classic est passée de la plage au tapis rouge.",t:[[1978,"Californie"],[2000,"Paparazzi"],[2022,"Retour"]],q:"On l’appelait « ugly ». Trente ans plus tard, tout le monde en porte.",m:"Surf & pop"},
"levi's":{w:"Un tailleur de San Francisco et un drapier ont ajouté des rivets à un pantalon de travail. Le jean était né.",who:"Levi Strauss et Jacob Davis, brevet en 1873. Le 501 est devenu le modèle de référence.",what:"Western, rock, hip-hop : le 501 est le seul vêtement qui a traversé tous les genres musicaux sans changer.",t:[[1873,"Brevet"],[1890,"501"],[1936,"Red Tab"]],q:"Un pantalon de mineur devenu uniforme de rock star. Aucune marque n’a fait mieux avec moins.",m:"Denim & musique"},
"stone island":{w:"Massimo Osti voulait teindre des tissus militaires et en faire des vêtements. La boussole est devenue un signe de reconnaissance.",who:"Massimo Osti, 1982, Bologne. L’Ice Jacket change de couleur avec la température.",what:"Casuals anglais, rap, techwear : le badge amovible se collectionne autant que la veste.",t:[[1982,"Bologne"],[1989,"Ice Jacket"],[2011,"Ghost"]],q:"Le badge s’enlève. C’est justement pour ça que tout le monde le reconnaît.",m:"Casuals & techwear"},
"cp company":{w:"Chester Perry devient C.P. Company en 1978 : des vêtements d’ouvrier teints à la main, puis des pièces techniques.",who:"Massimo Osti encore lui, puis les équipes de la marque. La Mille Miglia date de 1988.",what:"Casuals, football, photographie italienne : les vestes aux lunettes intégrées sont devenues culte.",t:[[1971,"Chester Perry"],[1978,"C.P. Company"],[1988,"Mille Miglia"]],q:"Des vestes conçues pour observer : c’est presque une déclaration d’intention.",m:"Casuals & Italie"},
"off-white":{w:"Virgil Abloh a transformé un site de mode en marque, avec des guillemets comme signature.",who:"Virgil Abloh, 2012. « The Ten » avec Nike en 2017 a changé la façon dont les sneakers se racontent.",what:"Rap, design, architecture : le zip-tie et le texte entre guillemets sont devenus un langage.",t:[[2012,"Milan"],[2017,"The Ten"],[2021,"Héritage"]],q:"Mettre un mot entre guillemets, c’était déjà une façon de dire que tout est une citation.",m:"Mode & rap"},
"essentials":{w:"La ligne plus simple de Fear of God, pensée pour porter large sans réfléchir.",who:"Jerry Lorenzo, 2018, Los Angeles. Fear of God est née en 2013.",what:"Rap californien, tunnel walk NBA, gym : le hoodie beige est devenu un uniforme.",t:[[2013,"Fear of God"],[2018,"Essentials"],[2023,"Rééditions"]],q:"Une ligne sans logo, et pourtant reconnaissable à dix mètres. C’est fort.",m:"Rap & basket"},
"casablanca":{w:"Une marque française qui mélange le tennis, le luxe et les couleurs des années 70.",who:"Charaf Tajer, 2018, Paris. Le nom vient de la ville natale de sa famille.",what:"Tennis, cinéma, jet-set : les maillots en soie sont faits pour les clips et les vacances.",t:[[2018,"Paris"],[2020,"Tennis"],[2022,"Maison"]],q:"Le tennis country-club, mais version après-minuit. C’est toute la blague.",m:"Tennis & luxe"},
"gramicci":{w:"Un grimpeur californien voulait un pantalon qui ne le bloque pas quand il lève la jambe.",who:"Mike Graham, grimpeur des Stonemasters, 1982, Ventura (Californie). La G-Pant arrive en 1988 avec sa ceinture intégrée.",what:"Grimpe, skate, Japon : la G-Pant est devenue un basique du vestiaire outdoor.",t:[[1982,"Yosemite"],[1988,"G-Pant"],[2020,"Retour"]],q:"La ceinture tissée vient d’une contrainte d’escalade. Aujourd’hui, c’est un détail de style.",m:"Outdoor & skate"},
"balenciaga":{w:"Une maison de couture espagnole transformée en laboratoire de la mode de rue par Demna.",who:"Cristóbal Balenciaga, 1917 ; Demna arrive en 2015. La Triple S sort en 2017.",what:"Rap, paparazzi, jeux vidéo : la sneaker la plus lourde du marché est devenue un mème assumé.",t:[[1917,"Couture"],[2015,"Demna"],[2017,"Triple S"]],q:"Faire une chaussure volontairement trop grosse, c’était une blague. Puis tout le monde a suivi.",m:"Couture & rue"},
"dior":{w:"La maison du New Look a mis des années avant de faire des sneakers, puis a rattrapé le temps très vite.",who:"Christian Dior, 1947. La B23 et la B30 arrivent avec Kim Jones, de 2018 à aujourd’hui.",what:"Musique, art, cinéma : les sneakers de maison sont devenues des pièces de soirée.",t:[[1947,"New Look"],[2018,"B23"],[2021,"B30"]],q:"Le tailleur-bar a fait la maison. La sneaker a fait la file d’attente.",m:"Couture & musique"},
"louis vuitton":{w:"Un malletier parisien de 1854 devenu, avec Virgil Abloh, la maison la plus regardée du rap.",who:"Louis Vuitton, 1854 ; Virgil Abloh dirige le prêt-à-porter de 2018 à 2021.",what:"Rap, basket, art contemporain : le monogramme est un fond d’écran avant d’être un logo.",t:[[1854,"Malle"],[2018,"Virgil"],[2021,"Héritage"]],q:"Le monogramme a traversé deux siècles, y compris les clips où il n’avait pas le droit d’apparaître.",m:"Luxe & rap"},
"ami paris":{w:"Une marque parisienne qui voulait habiller les gens dans la rue, pas sur un podium.",who:"Alexandre Mattiussi, 2011, Paris. Le logo est un cœur avec un A.",what:"Cinéma, photo de rue : la maille et la veste en jean ont remplacé le costume.",t:[[2011,"Paris"],[2013,"Cœur A"],[2020,"International"]],q:"Un cœur dessiné à la main sur un sweat : c’est tout le programme.",m:"Paris & cinéma"},
"jacquemus":{w:"Une marque née d’un hommage familial, devenue la plus solaire du vestiaire français.",who:"Simon Porte Jacquemus, 2008, Marseille. Les mini-sacs ont fait le tour du monde.",what:"Photo, clips, Provence : les défilés dans les champs de lavande sont devenus des images.",t:[[2008,"Marseille"],[2018,"Mini sac"],[2023,"Provence"]],q:"Faire défiler dans un champ, c’était moins cher qu’un studio et beaucoup plus mémorable.",m:"Provence & photo"},
"billionaire boys club":{w:"Pharrell et Nigo ont fait une marque qui ressemble à un vaisseau spatial et à un magazine de skate.",who:"Pharrell Williams et Nigo, 2003. Ice Cream est la ligne sœur.",what:"Rap, skate, manga : le logo astronaute est devenu un signe des années 2000.",t:[[2003,"BBC"],[2004,"Ice Cream"],[2020,"Retour"]],q:"Une marque de rap avec des motifs de dessin animé : personne ne faisait ça en 2003.",m:"Rap & manga"},
"skims":{w:"De la lingerie pensée pour toutes les morphologies, devenue une marque de superpositions.",who:"Kim Kardashian, 2019. Le nom a remplacé « Kimono » après une polémique.",what:"Télé-réalité, sport, tapis rouge : la robe gainante est devenue une pièce de tous les jours.",t:[[2019,"Lancement"],[2021,"Sport"],[2023,"Homme"]],q:"Le vêtement qui se porte sous tout a fini par se porter comme tout.",m:"Pop & silhouette"},
"type:sneaker":{w:"La sneaker est née sur les pistes d’athlétisme avant de devenir la chaussure de tous les jours. Sa forme raconte une époque : la course, le basket, le skate.",who:"Chaque marque a sa lignée : running américain, basket, trail français. La silhouette dit souvent d’où elle vient.",what:"Le rap l’a mise en vitrine, le skate l’a usée, le cinéma l’a rendue iconique.",t:[[1917,"Caoutchouc"],[1987,"Bulle visible"],[2020,"Retour runner"]],q:"Une sneaker se juge d’abord à sa semelle. Le reste, c’est de la littérature.",m:"Running & rue"},
"type:veste":{w:"La veste est la pièce qui protège et qui signe une silhouette. Une épaule, une poche, et tout change.",who:"Du blouson d’aviateur à la veste de travail, chaque modèle vient d’un besoin concret.",what:"Cinéma, musique, skate : la veste est le vêtement qu’on remarque avant le visage.",t:[[1931,"Aviateur"],[1980,"Workwear"],[2020,"Techwear"]],q:"Une bonne veste ne se choisit pas à sa couleur mais à ce qu’elle fait de tes épaules.",m:"Extérieur & cinéma"},
"type:manteau":{w:"Le manteau est né d’un problème de froid, pas d’un problème de style. C’est ce qui le rend si facile à porter.",who:"Parkas militaires, doudounes d’alpinisme, trenchs de ville : trois écoles, trois façons de se couvrir.",what:"Le hip-hop des années 90 a fait de la doudoune oversize un uniforme, et le cinéma n’a jamais arrêté de filmer des trenchs.",t:[[1914,"Trench"],[1992,"Nuptse"],[2020,"Puffer"]],q:"Un manteau trop grand, c’est un manteau qui a de la place pour l’histoire.",m:"Hiver & hip-hop"},
"type:sweat":{w:"Le sweat vient du sport universitaire américain : une maille épaisse pour transpirer, puis pour traîner.",who:"Les équipements d’athlétisme des années 30, puis le hoodie, devenu uniforme de la rue.",what:"Rock, skate, rap : le hoodie est le vêtement le plus politique du dressing, et le plus confortable.",t:[[1930,"Sport"],[1970,"Hoodie"],[1990,"Rue"]],q:"Le hoodie a été interdit dans des centres commerciaux. Ça en dit long sur son pouvoir.",m:"Sport & rue"},
"type:tshirt":{w:"Le t-shirt est un sous-vêtement militaire devenu la première surface d’expression du siècle.",who:"Les soldats américains l’ont ramené d’Europe ; les marques l’ont imprimé dans les années 50.",what:"Punk, rap, manga : un t-shirt est un flyer qu’on porte.",t:[[1913,"Sous-vêtement"],[1950,"Imprimé"],[1990,"Logo"]],q:"Un t-shirt coûte trois fois rien et dit tout de toi. C’est le meilleur rapport qualité-prix de la culture.",m:"Musique & logos"},
"type:pantalon":{w:"Le pantalon de travail est la base de tout vestiaire streetwear : solide, large, avec des poches utiles.",who:"Carhartt, Dickies, Levi’s : trois héritages ouvriers devenus des références de style.",what:"Skate, rap West Coast, chantier : le pantalon raconte ce qu’on fait de sa journée.",t:[[1873,"Denim"],[1967,"874"],[1990,"Skate"]],q:"Un pantalon de travail porte ses traces. C’est pour ça qu’on les collectionne.",m:"Travail & skate"},
"type:short":{w:"Le short est né du sport et de la chaleur. Sa longueur dit presque tout de la décennie.",who:"Basket, running, surf : chaque discipline a imposé sa coupe.",what:"Basket des 90’s, skate, cinéma d’été : le short long est revenu, puis le court aussi.",t:[[1930,"Sport"],[1990,"Baggy"],[2020,"Retour court"]],q:"La longueur du short est le seul vrai indicateur de l’époque où une photo a été prise.",m:"Sport & été"},
"type:chemise":{w:"La chemise est un vêtement de bureau que le streetwear a emprunté pour le porter ouvert, froissé, trop grand.",who:"Flanelle, oxford, overshirt : trois épaisseurs pour trois saisons.",what:"Grunge, hip-hop, cinéma : la chemise ouverte sur un t-shirt est un classique qui ne meurt pas.",t:[[1920,"Oxford"],[1990,"Grunge"],[2020,"Overshirt"]],q:"Une chemise trop grande vaut mieux qu’une chemise trop sage.",m:"Grunge & rue"},
"type:sac":{w:"Le sac est le seul accessoire qui accompagne vraiment la journée : il doit tenir, pas seulement briller.",who:"Du sac de cours au sac technique, chaque forme vient d’un usage.",what:"Skate, voyage, cinéma : le logo sur une bandoulière est devenu un signe de reconnaissance.",t:[[1950,"Écolier"],[1980,"Banane"],[2020,"Mini sac"]],q:"On juge un sac à ce qu’il contient, mais on le choisit à ce qu’il raconte.",m:"Rue & voyage"},
"type:couvre-chef":{w:"La casquette protège du soleil avant d’être un logo. Sa forme raconte un sport ou un quartier.",who:"Béret militaire, casquette de baseball, bonnet de chantier : trois héritages.",what:"Rap, skate, cinéma : la casquette est devenue une signature, portée à l’envers ou vissée.",t:[[1900,"Baseball"],[1980,"Rap"],[2020,"Y2K"]],q:"Une casquette ne va pas à tout le monde. C’est justement pour ça qu’on la remarque.",m:"Sport & rap"},
"edwin":{w:"Un importateur de jeans américains d’Ueno a fini par couper ses propres denims, parce que les modèles US étaient trop rigides et trop chers pour le marché japonais.",who:"M. Tsunemi, 1947, Tokyo. Le premier jean Edwin sort en 1961 ; le stone wash est développé dans les années 80.",what:"Denim japonais, coupe droite, selvedge arc-en-ciel : Edwin est un pilier du workwear nippon et une référence pour les amateurs de brut.",t:[[1947,"Ueno"],[1961,"Premier jean"],[1980,"Stone wash"]],q:"Le Japon a appris le denim chez les Américains, puis l’a retissé plus dense et plus précis.",m:"Denim & Japon"},
"palm angels":{w:"Un livre photo sur les skateurs de Venice Beach, transformé en marque de streetwear de luxe fabriquée en Italie.",who:"Francesco Ragazzi, 2015, entre Milan et Los Angeles. Le livre « Decoding Palm Culture » date de 2014.",what:"Skate, rap, podiums : la chemise palmée et le sweat au logo oversize sont devenus des pièces de clip.",t:[[2014,"Livre"],[2015,"Marque"],[2019,"Podiums"]],q:"Le skate n’y est pas une tendance : c’est le point de départ du dossier.",m:"Skate & luxe"},
"calvin klein":{w:"Une marque new-yorkaise qui a compris avant les autres qu’un vêtement se vend aussi par la photo qui le montre.",who:"Calvin Klein et Barry Schwartz, 1968, New York. L’underwear arrive en 1982, CK One en 1994.",what:"Noir et blanc, Kate Moss, boxers apparents : Calvin Klein a inventé la mode qu’on montre en dessous.",t:[[1968,"New York"],[1982,"Underwear"],[1994,"CK One"]],q:"Le minimalisme américain, c’est une coupe propre et une photo qui ne pardonne pas.",m:"Minimal & pub"},
"universal works":{w:"Un designer qui a grandi dans le workwear du samedi et les sous-cultures des années 80 voulait des vêtements simples, bien coupés, pas surdesignés.",who:"David Keyte, 2009, Nottingham — première collection montée sur sa table de cuisine.",what:"Chore jackets, pantalons larges, tissus japonais : le vestiaire ouvrier britannique, sans nostalgie.",t:[[2009,"Nottingham"],[2013,"Soho"],[2020,"Boro"]],q:"Faire simple est plus difficile que faire compliqué. Universal Works en a fait une méthode.",m:"Workwear & Midlands"},
"vans":{w:"Deux frères ont ouvert une usine de chaussures en Californie et vendu leur première paire le jour de l’ouverture.",who:"Paul Van Doren et ses associés, 1966, Anaheim. La Era arrive en 1976, la Old Skool en 1977.",what:"Skate, punk, cinéma : la Old Skool et la Slip-On sont devenues des uniformes de lycée et de spot.",t:[[1966,"Anaheim"],[1976,"Era"],[1990,"Skate"]],q:"La semelle gaufrée était une question d’adhérence. Elle est devenue une signature.",m:"Skate & Californie"},
"patagonia":{w:"Un grimpeur qui forgeait ses propres pitons a fini par faire des vêtements pour ne pas abîmer les falaises.",who:"Yvon Chouinard, 1973, Ventura. Chouinard Equipment existe depuis 1957.",what:"Alpinisme, surf, cinéma : la Synchilla et la Retro-X sont devenues des vestes de ville.",t:[[1957,"Pitons"],[1973,"Patagonia"],[2011,"Don’t buy"]],q:"La meilleure veste est celle qu’on garde vingt ans. La marque l’a écrit dans une pub.",m:"Alpinisme & écologie"},
"clarks":{w:"Une marque de chaussures de campagne anglaise qui a copié une botte aperçue au Caire pour en faire un basique de la rue.",who:"Cyrus et James Clark, 1825, Street (Somerset). La Desert Boot arrive en 1950, la Wallabee en 1967.",what:"Mods, britpop, hip-hop : la Wallabee est passée du désert aux clips sans perdre sa semelle crêpe.",t:[[1825,"Somerset"],[1950,"Desert Boot"],[1967,"Wallabee"]],q:"Une semelle en crêpe et deux lacets : personne n’a fait mieux depuis 1950.",m:"Angleterre & hip-hop"},
"a.p.c.":{w:"Un atelier parisien qui a fait du jean brut et du minimalisme une position, pas un style.",who:"Jean Touitou, 1987, Paris. Premier magasin à Tokyo en 1991, à New York en 1993.",what:"Denim japonais, sac demi-lune, musique : A.P.C. habille les gens qui n’aiment pas qu’on les remarque.",t:[[1987,"Paris"],[1991,"Tokyo"],[2018,"Demi-lune"]],q:"Pas de logo, pas de saison spectaculaire : juste une coupe qui tient.",m:"Minimal & denim"},
"supreme":{w:"Une boutique de skate de Lafayette Street devenue la référence de la hype mondiale, sans changer de quartier.",who:"James Jebbia, 1994, New York. Le box logo arrive la même année.",what:"Skate, art, rap : les collabs et les drops du jeudi ont changé la façon dont on achète des vêtements.",t:[[1994,"Lafayette"],[2002,"Collabs"],[2020,"VF Corp"]],q:"Le box logo est un rectangle rouge. C’est aussi l’un des signes les plus puissants du siècle.",m:"Skate & hype"},
"denim tears":{w:"Une marque qui utilise le vêtement pour raconter l’histoire noire américaine, avec une couronne de coton comme emblème.",who:"Tremaine Emory, 2019, New York.",what:"Levi’s, coton, diaspora : chaque collection est un chapitre, pas une saison.",t:[[2019,"New York"],[2020,"Levi’s"],[2023,"Héritage"]],q:"La couronne de coton n’est pas un logo : c’est une phrase.",m:"Histoire & denim"},
"on":{w:"Un triathlète et deux amis ont bricolé une semelle avec des tuyaux d’arrosage pour amortir sans écraser le pied.",who:"Olivier Bernhard, David Allemann et Caspar Coppetti, 2010, Zurich. Roger Federer devient actionnaire en 2019.",what:"Running, tennis, bureau : la Cloud est devenue une chaussure de tous les jours, portée avec un pantalon large.",t:[[2010,"Zurich"],[2019,"Federer"],[2023,"Cloud en ville"]],q:"La semelle ressemble à un nuage. Le nom n’a pas été choisi au hasard.",m:"Running & Suisse"},
"umbro":{w:"Deux frères de Manchester ont habillé le football anglais, puis le football tout court.",who:"Harold et Wallace Humphreys, 1924, Manchester. L’Angleterre gagne la Coupe du monde 1966 en Umbro.",what:"Terrain, casuals, rap : le double losange a traversé les tribunes et les clips.",t:[[1924,"Manchester"],[1966,"Mondial"],[2020,"Retour casual"]],q:"Un maillot de football est le seul vêtement qui porte une date.",m:"Football & tribunes"},
"saucony":{w:"Une marque de running de Pennsylvanie nommée d’après une rivière, devenue une valeur sûre des looks rétro.",who:"Fondée en 1898 à Kutztown ; la Jazz arrive en 1979, la Grid en 1991.",what:"Marathons, dad-shoe, collabs : la Shadow et la Jazz sont devenues des pièces de vestiaire.",t:[[1898,"Pennsylvanie"],[1979,"Jazz"],[1991,"Grid"]],q:"Saucony n’a jamais cherché à être cool. C’est peut-être pour ça que ça a marché.",m:"Running & rétro"},
"cole buxton":{w:"Un designer de sportswear technique qui a décidé de faire des hoodies simples, coupés juste, vendus directement.",who:"Cole Buxton, 2014, Londres ; Jonny Wilson rejoint l’aventure en 2018.",what:"Gym, sortie, Instagram : la marque a bâti son image sur le drop et le vêtement de tous les jours.",t:[[2014,"Londres"],[2018,"Jonny Wilson"],[2020,"Soho"]],q:"Un hoodie bien coupé vaut mieux que dix logos.",m:"Sportswear & Londres"},
"a bathing ape":{w:"Un designer japonais a fait de Tokyo un laboratoire de la culture pop, avec un singe et des collabs en série.",who:"Nigo, 1993, Ura-Harajuku. La Bapesta arrive en 2000, le shark hoodie en 2004.",what:"Hip-hop, manga, sneakers : BAPE est le repère absolu des années 2000, du clip au terrain de skate.",t:[[1993,"Tokyo"],[2000,"Bapesta"],[2004,"Shark"]],q:"BAPE a compris avant tout le monde qu’un vêtement pouvait être un personnage.",m:"Tokyo & pop"},
"patta":{w:"Deux amis d’Amsterdam ont ouvert une boutique pour vendre les marques qu’ils rapportaient déjà dans leurs valises.",who:"Guillaume Schmidt et Edson Sabajo, 2004, Amsterdam.",what:"Air Max, rap, photo : les collabs Patta x Nike sont devenues des pièces de collection.",t:[[2004,"Amsterdam"],[2009,"Air Max"],[2015,"Collabs"]],q:"Une boutique de quartier devenue une marque globale, sans quitter Amsterdam.",m:"Air Max & Amsterdam"},
"gucci":{w:"Une marque de bagages florentine devenue le symbole du luxe italien, puis l’une des premières maisons à comprendre le pouvoir du rap.",who:"Guccio Gucci, 1921, Florence. Le mocassin Horsebit arrive en 1953 ; Tom Ford relance la maison en 1995.",what:"Hip-hop, cinéma, jet-set : le monogramme GG et le mors ont habité les clips avant les podiums.",t:[[1921,"Florence"],[1953,"Horsebit"],[1995,"Tom Ford"]],q:"Le monogramme a été copié partout, y compris là où la maison n’avait rien vendu.",m:"Luxe & rap"},
"damson madder":{w:"Une créatrice londonienne fatiguée des mauvaises pratiques de l’industrie a monté sa marque avec des tissus recyclés et des couleurs franches.",who:"Emma Hill, printemps 2020, Londres.",what:"Jeans léopard, blouses à volants, imprimés : une mode féminine assumée, produite en petites séries.",t:[[2020,"Londres"],[2024,"New York"],[2025,"5 ans"]],q:"Le nom vient de deux teintes testées au début : « damson » (prune) et « madder » (garance).",m:"Londres & couleur"},
"mki":{w:"Un concept-store de Leeds qui a fini par produire sa propre ligne, inspirée par une tribu de Tokyo des années 60.",who:"Vik Tailor, 2010, Leeds. Le nom vient des Miyuki-Zoku, jeunes de Ginza qui ont importé le style ivy league en 1964.",what:"Vestes en cuir, pantalons larges, maille épaisse : du menswear britannique fabriqué avec des tissus japonais.",t:[[1964,"Miyuki-Zoku"],[2010,"Leeds"],[2020,"International"]],q:"Le nom est japonais, la coupe est anglaise, l’adresse est dans le Yorkshire.",m:"Leeds & Tokyo"},
"amiri":{w:"Un designer de Los Angeles qui a commencé par des pièces de scène uniques pour des musiciens, puis a fait du denim destroy un produit de luxe.",who:"Mike Amiri, 2014, Los Angeles. Premier défilé à Paris en 2018.",what:"Skate, rock, rap : le jean MX1 et les vestes en cuir brodées ont défini le luxe streetwear américain.",t:[[2014,"Los Angeles"],[2018,"Paris"],[2023,"OTB"]],q:"Une pièce de scène faite à la main, multipliée en collection : c’est toute l’histoire d’Amiri.",m:"Rock & Los Angeles"},
"lanvin":{w:"La plus ancienne maison de couture française encore en activité, née d’un chapeau et d’une couleur bleue inventée pour une fille.",who:"Jeanne Lanvin, 1889, Paris. Alber Elbaz dirige la maison de 2001 à 2015.",what:"Couture, parfum Arpège, sneakers à bride : la maison a traversé les époques sans jamais se figer.",t:[[1889,"Paris"],[1927,"Arpège"],[2001,"Elbaz"]],q:"Le bleu Lanvin vient d’un portrait de famille. C’est peut-être la plus belle origine de couleur du vestiaire.",m:"Couture & Paris"},
"peachy den":{w:"Une marque londonienne née d’un manque dans le dressing d’une bande d’amies : des pantalons et des combinaisons qui tiennent sans serrer.",who:"Isabella Weatherby, janvier 2019, Londres. D’abord un side hustle expédié à l’heure du déjeuner, aujourd’hui une équipe d’une douzaine de femmes dans l’East London.",what:"Combinaison Kernel, pantalon Mimi, cardigan Celeste : des pièces en séries courtes, fabriquées à Londres, pensées pour se porter du matin au soir.",t:[[2019,"Londres"],[2020,"Kernel"],[2026,"Soho"]],q:"« Peachy » n’est pas un fruit : c’est l’état dans lequel on est censé se sentir en portant la pièce.",m:"Londres & quotidien"},
"kardo":{w:"Un Londres-Punjab : des chemises coupées à la main en Inde, avec les tissus que l’industrie du prêt-à-porter laisse aux artisans.",who:"Rikki Kher, 2013, New Delhi. Né à Londres de parents punjabis, il dirigeait le sourcing textile avant de monter son atelier avec un tailleur et une machine.",what:"Block print du Rajasthan, ikat d’Andhra Pradesh, indigo naturel, chikankari : chaque pièce est cousue de bout en bout par un seul tailleur, la règle « ONExONE ».",t:[[2013,"New Delhi"],[2023,"Dix ans"],[2025,"Boutique"]],q:"Le tissu vient d’un village, la couture d’une seule paire de mains : la traçabilité n’est pas un argument, c’est la méthode.",m:"Artisanat & Inde"},
"entire studios":{w:"Deux stylistes néo-zélandais passés par Yeezy ont lancé une marque unisexe avec une seule doudoune, et aucun logo.",who:"Dylan Richards Diaz et Sebastian Hunt, 2020, Los Angeles. Rencontrés ados sur Tumblr, ils ont stylé Kanye West pendant quatre ans avant de se lancer.",what:"Doudoune PFD, hoodies boxy, jersey lourd : des volumes larges et des couleurs décalées, portés par les clips et les paparazzi.",t:[[2020,"Los Angeles"],[2022,"Puffer PFD"],[2023,"Selfridges"]],q:"Une doudoune, pas de logo, et pourtant reconnaissable en une seconde : c’est la silhouette qui fait le travail.",m:"Los Angeles & volume"},
"homecore":{w:"La première marque de streetwear française est née d’un Parisien nourri de hip-hop qui ne trouvait aucun vêtement racontant cette culture.",who:"Alexandre Guarneri et Steph Cop, 1992, Paris. Avant, ils imprimaient des t-shirts de graffiti au lycée, dès 1987.",what:"Valeurs Zulu Nation (« Peace, Love, Unity and Having Fun »), survêtements larges, puis tailoring discret : la ligne rouge dans le dos est devenue la signature.",t:[[1987,"T-shirts"],[1992,"Homecore"],[2024,"Trois décennies"]],q:"Homecore a habillé le hip-hop français avant que la mode ne sache qu’il existait.",m:"Hip-hop & Paris"},
"staple":{w:"Un étudiant en design a imprimé un t-shirt pour lui, est entré dans une boutique de downtown Manhattan et en est ressorti avec une commande de douze pièces.",who:"Jeff Staple, 1997, New York. Le pigeon, oiseau le plus commun de la ville, devient son emblème.",what:"T-shirts, hoodies, collabs : le Nike SB Dunk « Pigeon » de 2005 a fait entrer la culture sneaker dans le grand public.",t:[[1997,"New York"],[2005,"Pigeon Dunk"],[2022,"25 ans"]],q:"Choisir le pigeon plutôt que l’aigle : c’est toute la blague, et toute la ville.",m:"New York & sneakers"},
"club 1984":{w:"Un label londonien qui mélange le football du samedi, l’Amérique des années 80 et des visuels de souvenirs de vacances.",who:"Louis Brown, 2020, Londres ; Nathan Malcolm rejoint la direction en 2022. Les collections sont produites au Portugal et en Turquie.",what:"Hoodies lavés épais, t-shirts à graphismes, chemises cubaines : des drops limités, sans restock, vendus d’abord sur un site ouvert quelques jours par mois.",t:[[2020,"Londres"],[2022,"Direction"],[2024,"30 Under 30"]],q:"1984 n’est pas une année de naissance : c’est un point de repère culturel, et la marque le revendique.",m:"Football & nostalgie"},
"butter goods":{w:"Deux amis de Perth trouvaient que les marques de skate australiennes avaient disparu : ils ont monté la leur, dans la ville la plus isolée du pays.",who:"Garth Mariano et Matt Evans, 2008, Perth. Ils quittent leur travail en 2007 pour étudier le graphisme, puis impriment leurs premiers t-shirts.",what:"Graphismes empruntés au jazz et au skate des années 90, coupes larges, pantalons en velours côtelé : une vraie ligne de skate, portée par une équipe.",t:[[2008,"Perth"],[2015,"International"],[2020,"Lo-Fi"]],q:"L’isolement de Perth a fait le style : personne à qui plaire, donc des idées à soi.",m:"Skate & Perth"},
"barbour":{w:"Une maison du Northumberland qui habillait marins et fermiers de vêtements huilés, devenue le manteau des campagnes anglaises puis de la ville.",who:"John Barbour, 1894, South Shields. La Bedale (1980) et la Beaufort (1983) restent les deux coupes les plus portées.",what:"La wax jacket : coton huilé, doublure tartan, poches profondes. Faite pour le mauvais temps en mer, portée aujourd’hui par-dessus un sweat.",t:[[1894,"South Shields"],[1980,"Bedale"],[1983,"Beaufort"]],q:"Le tartan n’a jamais été décoratif : c’est la doublure qui sèche le dos après la pluie.",m:"Campagne & pluie"},
"acne studios":{w:"Une maison suédoise née d’un projet de jeans : cent paires de brut données à des amis, puis une marque de mode qui garde un pied dans la rue.",who:"Jonny Johansson et trois associés, 1996, Stockholm. Le nom vient d’« Ambition to Create Novel Expressions ».",what:"Denim brut, coupes larges, maille douce, couleurs franches : une mode scandinave qui ne ressemble pas au minimalisme scandinave.",t:[[1996,"Cent jeans"],[2006,"Défilé"],[2017,"Parfums"]],q:"Cent paires de jeans distribuées à des amis : le premier marketing d’Acne était un cadeau.",m:"Stockholm & denim"},
"prada":{w:"Une maison de maroquinerie milanaise devenue maison de couture, qui a mis le nylon industriel dans le vestiaire de luxe.",who:"Mario Prada, 1913, Milan. Miuccia Prada reprend la maison en 1978 et lance le nylon en 1984.",what:"Le sac en nylon, les lignes sobres, les couleurs acides : le luxe italien sans ornement.",t:[[1913,"Milan"],[1978,"Miuccia"],[1984,"Nylon"]],q:"Le nylon était un tissu de sac militaire : c’est précisément ce qui en a fait du luxe.",m:"Milan & nylon"},
"burberry":{w:"Un drapier du Hampshire qui a inventé un tissu imperméable pour les tranchées, et dont le tartan est devenu un motif mondial.",who:"Thomas Burberry, 1856, Basingstoke. La gabardine est brevetée en 1879 ; le trench est adopté par les officiers britanniques pendant la Première Guerre mondiale.",what:"Trench, gabardine, doublure à carreaux : un vestiaire militaire devenu signe de reconnaissance.",t:[[1856,"Basingstoke"],[1879,"Gabardine"],[1914,"Trench"]],q:"Le trench n’a pas été dessiné pour la mode : il a été dessiné pour la boue des tranchées.",m:"Londres & pluie"},
"tala":{w:"Une marque de sportswear féminin née sur les réseaux, qui fabrique ses leggings en matières recyclées et les vend en direct.",who:"Grace Beverley, 2019, Londres. La marque est passée des réseaux sociaux à une gamme complète de sport.",what:"Leggings, brassières, sweats assortis, tailles inclusives : du sport pensé pour la salle et pour la rue.",t:[[2019,"Londres"],[2021,"Sweat"],[2024,"Tailles"]],q:"Le legging n’est plus un vêtement de sport : c’est devenu la base du dressing.",m:"Londres & sport"},
"__defaut":{w:"Chaque pièce a une raison d’exister : un besoin, un sport, un uniforme détourné. C’est cette origine qui la rend intéressante.",who:"La marque, le designer ou la collab raconte souvent plus que la fiche produit.",what:"Musique, cinéma, jeu vidéo, skate : le streetwear se nourrit d’images avant de faire des vêtements.",t:[[1950,"Origine"],[1990,"Détournement"],[2020,"Réédition"]],q:"La mode passe, les uniformes restent. C’est pour ça qu’on regarde les uniformes.",m:"Culture & vêtements"}
};
HISTOIRES["adidas originals"]=HISTOIRES["adidas"];
HISTOIRES["air jordan"]=HISTOIRES["jordan"];
HISTOIRES["icecream"]=HISTOIRES["billionaire boys club"];
HISTOIRES["billionaire boys club/ice cream"]=HISTOIRES["billionaire boys club"];
HISTOIRES["fear of god essentials"]=HISTOIRES["essentials"];
HISTOIRES["hoka®"]=HISTOIRES["hoka"];
HISTOIRES["levis"]=HISTOIRES["levi's"];
/* Histoires ajoutées par l'agent, avec leurs sources (data/histoires.json).
   Les textes écrits à la main restent prioritaires : ce fichier ne fait
   qu'ajouter des marques qui n'en avaient pas. */
var HIST_EXTRA={},HIST_EXTRA_P=null;
function loadHistoiresExtra(){
if(HIST_EXTRA_P)return HIST_EXTRA_P;
HIST_EXTRA_P=fetch("data/histoires.json").then(function(r){return r.ok?r.json():{}}).then(function(j){HIST_EXTRA=(j&&j.items)||{};return HIST_EXTRA}).catch(function(){HIST_EXTRA={};return HIST_EXTRA});
return HIST_EXTRA_P;
}
function histoireOf(x){
var k=bkey(x);
return HIST_EXTRA[k]||HISTOIRES[k]||HISTOIRES["type:"+typeOf(x)]||HISTOIRES.__defaut;
}
function drawScribble(){
return '<svg class="scribble" viewBox="0 0 300 160" aria-hidden="true"><path d="M18 96c34-46 62-58 84-38 18 16 6 48-16 50-24 2-22-38 8-56 32-19 74-6 98 18 20 20 44 12 72-14"/><path d="M212 36c14-8 30-12 44-6"/></svg>';
}
function renderStories(){
var el=$("stories");
if(!el)return;
if(el.getAttribute("data-ready")==="1")return;
el.innerHTML=STORIES.map(function(s,i){
return '<button type="button" class="story" data-i="'+i+'" aria-label="'+esc(s.t)+' : '+esc(s.cta)+'">'+drawScribble()+
'<img src="'+esc(s.img)+'" alt="'+esc(s.tag)+" — "+esc(s.t)+'" loading="lazy" decoding="async">'+
'<span class="story-arrow" aria-hidden="true">↗</span>'+
'<span class="story-in"><span class="story-tag">'+esc(s.tag)+'</span><span class="story-t">'+esc(s.t)+'</span><span class="story-p">'+esc(s.p)+'</span><span class="story-cta">'+esc(s.cta)+' ↗</span></span></button>';
}).join("");
for(var i=0;i<STORIES.length;i++){el.children[i].addEventListener("click",storyGo.bind(null,i))}
}
function storyGo(i){
var s=STORIES[i];if(!s)return;
if(s.f.tri)$("tri").value=s.f.tri;
applyF({q:s.f.q||"",cat:s.f.cat||"all",type:s.f.type||"all",gen:"all",b:"",r:s.f.r||0,pm:null,sz:[],br:s.f.br||[],re:false});
goResults();
}
function firstImg(cat,type){
for(var i=0;i<D.length;i++){var x=D[i];if(x.image&&catOf(x)===cat&&typeOf(x)===type)return x.image}
return "";
}
function renderCatTiles(){
var el=$("catTiles");
if(!el)return;
el.innerHTML=TILES.map(function(t){
var n=0;D.forEach(function(x){if(catOf(x)===t[0]&&typeOf(x)===t[1])n++});
var img=firstImg(t[0],t[1]);
return '<button type="button" class="tile'+(CAT===t[0]&&TYPE===t[1]?" on":"")+'" data-c="'+t[0]+'" data-t="'+t[1]+'" aria-pressed="'+(CAT===t[0]&&TYPE===t[1])+'">'+
(img?'<img src="'+esc(thumb(img,300))+'" alt="" loading="lazy" decoding="async">':"")+
'<span>'+esc(t[2])+'<em>'+n+' articles</em></span></button>';
}).join("");
Array.prototype.forEach.call(el.querySelectorAll(".tile"),function(b){
b.addEventListener("click",function(){homeFilter(b.getAttribute("data-c"),b.getAttribute("data-t"))});
});
}
function homeFilter(cat,type){
TYPE_MORE=false;
applyF({q:"",cat:cat||"all",type:type||"all",gen:"all",b:"",r:0,pm:null,sz:[],br:[],re:false});
$("tri").value="remise";
goResults();
}
function renderTrending(){
var el=$("trending");
if(!el)return;
var seen={},top=[];
D.slice().sort(function(a,b){return (b.remise||0)-(a.remise||0)}).forEach(function(x){
if(top.length>=10||!x.image||x.inf)return;
var k=bkey(x)+"|"+typeOf(x);
if(seen[k])return;
seen[k]=1;top.push(x);
});
el.innerHTML=top.map(function(x,i){
var lo=basSuivi(x.lien);
var note=lo&&x.prix<=lo.min+0.01?"plus bas depuis "+lo.days+" j":"−"+x.remise+" %";
return '<button type="button" class="trend-item" data-l="'+esc(x.lien)+'">'+
'<span class="trend-img"><img src="'+esc(thumb(x.image,420))+'" alt="'+esc((x.marque||"")+" "+(x.nom||""))+'" loading="lazy" decoding="async" referrerpolicy="no-referrer"><span class="trend-rank">'+(i+1)+'</span><span class="trend-badge">−'+x.remise+' %</span></span>'+
'<span class="trend-in"><span class="trend-b">'+esc(x.marque)+" · "+esc(x.boutique)+'</span><span class="trend-t">'+esc(x.nom)+'</span>'+
'<span class="trend-p"><b>'+f(shoePriceBounds(x).min)+'</b><s>'+f(x.ancien_prix)+'</s></span>'+
'<span class="trend-go">'+esc(note)+' ↗</span></span></button>';
}).join("");
}
function renderHome(){
renderPaire();
renderStories();
renderCatTiles();
renderTrending();
renderPourVous();
}
function dealSignal(x){
var out=[];
var lo=basSuivi(x.lien);
if(lo&&lo.min>0){
if(x.prix<=lo.min+0.01)out.push(["low","Au plus bas depuis "+lo.days+" j"]);
else out.push(["note","Mini vu : "+f(lo.min)+" sur "+lo.days+" j"]);
}
var offer=sizeOfferList(x),dispo=0,total=0;
Object.keys(offer).forEach(function(k){total++;if(offer[k]&&offer[k].length)dispo++});
if(dispo&&dispo<=2&&total>=3)out.push(["stock","Stock limité : "+dispo+" taille"+(dispo>1?"s":"")]);
else if(epuisees(x).length)out.push(["stock",epuisees(x).length+" taille"+(epuisees(x).length>1?"s":"")+" épuisée"+(epuisees(x).length>1?"s":"")]);
else if(x.remise>=50)out.push(["hot","Grosse remise : −"+x.remise+" %"]);
return out.map(function(d){return '<span class="ds '+d[0]+'">'+esc(d[1])+'</span>'}).join("");
}
function sameUniverse(x){
var seen={},list=[];
D.forEach(function(y){
if(y.lien===x.lien||!y.image)return;
if(bkey(y)!==bkey(x)&&typeOf(y)!==typeOf(x))return;
var k=nkey(y);
if(k&&seen[k])return;
if(k)seen[k]=1;
list.push(y);
});
list.sort(function(a,b){return (b.remise||0)-(a.remise||0)});
return list.slice(0,4);
}
function storyBlockHtml(x){
var h=histoireOf(x);
var same=sameUniverse(x);
var srcHtml="";
if(h.src&&h.src.length){
srcHtml='<p class="story-src">Faits recoupés sur '+h.src.map(function(u){
var d=String(u).replace(/^https?:\/\/(www\.)?/,"").split("/")[0];
return '<a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(d)+'</a>';
}).join(" · ")+'</p>';
}
var sameHtml="";
if(same.length){
sameHtml='<div class="same"><div class="same-h"><strong class="lbl" style="margin:0">Dans le même univers</strong><span>'+esc(h.m)+'</span></div><div class="same-list">'+
same.map(function(y){
return '<button type="button" class="same-item" data-l="'+esc(y.lien)+'"><img src="'+esc(thumb(y.image,120))+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"><span class="same-in"><b>'+esc(y.nom)+'</b><em>'+f(shoePriceBounds(y).min)+" · −"+y.remise+' %</em></span></button>';
}).join("")+'</div></div>';
}
return '<section class="story-box" aria-labelledby="storyH"><p class="story-kicker">L’histoire</p><h3 class="story-h" id="storyH">Pourquoi cette pièce existe</h3>'+
'<p class="story-lead">'+esc(h.w)+'</p>'+
'<div class="story-grid"><div><h4>Qui est derrière</h4><p>'+esc(h.who)+'</p></div><div><h4>Ce que ça raconte</h4><p>'+esc(h.what)+'</p></div><div><h4>Le bon plan</h4><p>−'+x.remise+' % chez '+esc(x.boutique)+', soit '+f(x.ancien_prix-x.prix)+' de moins. '+(x.inf?'Prix barré à vérifier chez la boutique.':(x._grpN>1?'Même pièce comparée chez '+x._grpN+' boutiques.':'Prix relevé directement sur la fiche boutique.'))+'</p></div></div>'+
'<ol class="timeline">'+h.t.map(function(p){return '<li><b>'+p[0]+'</b><span>'+esc(p[1])+'</span></li>'}).join("")+'</ol>'+
'<blockquote class="story-quote">'+esc(h.q)+'<cite>'+esc(h.m)+'</cite></blockquote>'+srcHtml+sameHtml+'</section>';
}

/* ---------- Identité : ce qui rattache une pièce à une marque ----------
   Une année de naissance et une signature courte par marque, reprises sur
   la carte et en tête de fiche. Ce sont les repères des HISTOIRES ci-dessus,
   rien d'inventé et aucune date décorative. */
var SIG={
"nike":[1964,"Le swoosh de 1964 : la course avant la mode"],
"jordan":[1985,"La paire que la NBA a voulu interdire"],
"adidas":[1949,"Les trois bandes, nées sur un terrain"],
"adidas originals":[1949,"Le trèfle : la rue avant le stade"],
"new balance":[1906,"Des semelles orthopédiques devenues sneakers"],
"asics":[1949,"Onitsuka, le tigre de Kobe"],
"salomon":[1947,"L’alpinisme devenu mode"],
"hoka":[2009,"Le maximum d’amorti, né dans les Alpes"],
"converse":[1908,"La Chuck Taylor, universelle depuis 1917"],
"vans":[1966,"La semelle gaufrée du skate"],
"the north face":[1966,"Le Nuptse, né pour l’expédition"],
"carhartt wip":[1889,"Le workwear de Detroit"],
"dickies":[1922,"Le 874, pantalon d’atelier"],
"puma":[1948,"La Suede et le poing levé de 1968"],
"birkenstock":[1774,"La semelle liège de 1774"],
"ugg":[1978,"La botte de mouton des surfeurs"],
"levi's":[1853,"Le 501, riveté en 1873"],
"stone island":[1982,"Le badge amovible et le Tela Stella"],
"cp company":[1971,"La lentille et la teinture à froid"],
"off-white":[2013,"Le zip orange et les guillemets"],
"essentials":[2018,"Le basique Fear of God, sans logo"],
"casablanca":[2018,"La chemise cubaine et le tennis des 80’s"],
"gramicci":[1982,"Le pantalon d’escalade à entrejambe en V"],
"balenciaga":[1917,"La couture espagnole passée au streetwear"],
"dior":[1946,"Le tailleur Bar de 1947"],
"louis vuitton":[1854,"La malle plate de 1854"],
"ami paris":[2011,"Le cœur rouge d’Ami"],
"jacquemus":[2009,"Le minimalisme solaire du Sud"],
"billionaire boys club":[2005,"Le garçon riche de Pharrell"],
"skims":[2019,"La shapewear réécrite par Kim Kardashian"],
"edwin":[1947,"Le denim japonais de Tokyo"],
"palm angels":[2015,"Le skate vu de Milan"],
"calvin klein":[1968,"Le jean et la campagne de 1980"],
"universal works":[2009,"Le workwear de Nottingham"],
"patagonia":[1973,"Le fleece fait de bouteilles"],
"clarks":[1825,"La Wallabee et sa semelle crêpe"],
"a.p.c.":[1987,"Le jean brut sans logo"],
"supreme":[1994,"La box logo de Lafayette Street"],
"denim tears":[2019,"Le coton et l’histoire noire américaine"],
"on":[2010,"La semelle en tuyaux d’arrosage"],
"umbro":[1924,"Le double losange du football anglais"],
"saucony":[1898,"La Jazz, née sur les routes"],
"cole buxton":[2014,"Le sweat lourd de Manchester"],
"a bathing ape":[1993,"Le camo et le singe de Tokyo"],
"patta":[2004,"Le Suriname à Amsterdam"],
"gucci":[1921,"Le monogramme GG de Florence"],
"damson madder":[2020,"Les imprimés hauts en couleur de Londres"],
"mki":[2010,"Le Yorkshire, coupe japonaise"],
"amiri":[2014,"Le denim destroy de Los Angeles"],
"lanvin":[1889,"Le bleu Lanvin de 1889"],
"peachy den":[2019,"La combinaison qui tient sans serrer"],
"kardo":[2013,"La chemise cousue par un seul tailleur"],
"entire studios":[2020,"La doudoune sans logo"],
"homecore":[1992,"Le premier streetwear français"],
"staple":[1997,"Le pigeon de New York"],
"club 1984":[2020,"Le football et la nostalgie des 80’s"],
"prada":[1913,"Le nylon de 1984"],
"burberry":[1856,"Le trench et le tartan"],
"barbour":[1894,"La wax jacket du Northumberland"],
"acne studios":[1996,"Cent jeans bruts pour commencer"],
"butter goods":[2008,"Le skate de Perth, loin de tout"],
"tala":[2019,"Le legging britannique, sans détour"]
};
SIG["air jordan"]=SIG["jordan"];
SIG["icecream"]=SIG["billionaire boys club"];
SIG["billionaire boys club/ice cream"]=SIG["billionaire boys club"];
SIG["hoka®"]=SIG["hoka"];
SIG["levis"]=SIG["levi's"];
SIG["fear of god essentials"]=SIG["essentials"];
/* Repli par type : une identité large, sans date, pour les marques inconnues. */
var SIGTYPE={
"sneaker":[0,"La chaussure, l’uniforme de la rue"],
"botte":[0,"La botte, née pour marcher loin"],
"veste":[0,"La veste, la pièce qui tient la silhouette"],
"manteau":[0,"Le manteau, l’hiver en une couche"],
"sweat":[0,"Le sweat, le confort devenu vêtement de ville"],
"tshirt":[0,"Le t-shirt, la première toile"],
"pantalon":[0,"Le pantalon, la coupe avant le logo"],
"short":[0,"Le short, l’été en coupe large"],
"chemise":[0,"La chemise, empruntée au vestiaire du travail"],
"pull":[0,"Le pull, la maille héritée du sport"],
"sac":[0,"Le sac, la poche que l’on emporte"],
"couvre-chef":[0,"Le couvre-chef, le signe avant le vêtement"]
};
function sigOf(x){
var s=SIG[bkey(x)];
if(!s)s=SIGTYPE[typeOf(x)];
if(!s)return null;
return {y:s[0],t:s[1]};
}
function sigLine(x){
var s=sigOf(x);
if(!s)return "";
return '<div class="sig">'+(s.y?s.y+" · ":"")+esc(s.t)+'</div>';
}

/* ---------- La paire du jour -------------------------------------------
   Une sélection de modèles dont la date de création et l’idée d’origine sont
   documentées. Une paire différente chaque jour ; le jour de son anniversaire
   exact (deux dates connues au jour près), c’est elle qui passe devant. */
var PAIRES=[
{md:"03-26",exact:true,date:"26 mars 1987",y:1987,m:"Nike",n:"Air Max 1",k:["air max 1"],idee:"Tinker Hatfield coupe une running pour laisser voir la poche d’air, en s’inspirant du Centre Pompidou et de ses tuyaux apparents.",pour:"La première Air visible a fait de la technologie un motif : depuis, on dessine la semelle autour de l’air."},
{md:"03-16",exact:true,date:"16 mars 1966",y:1966,m:"Vans",n:"Authentic",k:["authentic"],idee:"Paul Van Doren ouvre ce jour-là une fabrique-boutique à Anaheim : la semelle gaufrée adhère au béton du skate.",pour:"Première Vans vendue le jour même de sa fabrication, elle a fixé la règle de la marque : faire des chaussures pour ceux qui les usent."},
{md:"04-01",date:"avril 1985",y:1985,m:"Nike",n:"Air Jordan 1",k:["air jordan 1","jordan 1"],idee:"Nike construit la légende sur une paire « interdite » par la NBA, quand l’amende visait en réalité la Air Ship.",pour:"La campagne a inventé le marketing de la sneaker comme objet de désir, et le mythe tient encore quarante ans après."},
{md:"03-01",date:"1985",y:1985,m:"Nike",n:"Dunk",k:["dunk"],idee:"Un programme « College Colors » pour les équipes universitaires : deux couleurs, une semelle plate, rien d’autre.",pour:"Quinze ans plus tard, les skateurs en font leur chaussure ; la SB de 2002 transforme un modèle de basket en objet de collection."},
{md:"01-01",date:"1995",y:1995,m:"Nike",n:"Air Max 95",k:["air max 95","am95"],idee:"Sergio Lozano dessine la chaussure comme un corps humain : la colonne vertébrale devient la semelle, les côtes les bandes.",pour:"Deux bulles d’air visibles, une silhouette de squelette : la 95 est la sneaker la plus imitée de la décennie."},
{md:"01-01",date:"1997",y:1997,m:"Nike",n:"Air Max 97",k:["air max 97","am97"],idee:"Christian Tresser s’inspire des trains à grande vitesse japonais : une ligne de métal, de l’air sur toute la longueur.",pour:"La première Air Max à air intégral a donné la sneaker la plus futuriste du catalogue."},
{md:"01-01",date:"1972",y:1972,m:"Nike",n:"Cortez",k:["cortez"],idee:"Bill Bowerman veut une running légère pour la piste : la mousse remplace les semelles en cuir.",pour:"Première Nike à porter le swoosh, elle a traversé le cinéma et le rap sans jamais changer de forme."},
{md:"01-01",date:"1969",y:1969,m:"adidas",n:"Superstar",k:["superstar"],idee:"Une coque en caoutchouc protège l’avant-pied des pivots sur le parquet : la « shell toe ».",pour:"En 1986, Run-DMC en fait un uniforme et signe le premier contrat de rap avec une marque de sport."},
{md:"01-01",date:"1971",y:1971,m:"adidas",n:"Stan Smith",k:["stan smith"],idee:"Une chaussure de tennis en cuir, signée d’un joueur : le nom suffit comme logo.",pour:"Renommée du nom de Stan Smith en 1978, elle reste l’une des sneakers les plus vendues au monde."},
{md:"01-01",date:"1950",y:1950,m:"adidas",n:"Samba",k:["samba"],idee:"Une semelle en gomme pour les terrains gelés, une tige souple : la chaussure d’entraînement du football.",pour:"Soixante-dix ans plus tard, elle est devenue une sneaker de ville, sans une seule campagne publicitaire."},
{md:"01-01",date:"1966",y:1966,m:"adidas",n:"Gazelle",k:["gazelle"],idee:"Une tige en daim et des bandes blanches : la Gazelle était faite pour la piste et les terrains secs.",pour:"Le daim a installé la sneaker dans la vie quotidienne, avant que le sportswear ne devienne une garde-robe."},
{md:"01-01",date:"1917",y:1917,m:"Converse",n:"Chuck Taylor",k:["chuck taylor","all star"],idee:"Une toile et une semelle en caoutchouc, dessinées pour le basket naissant.",pour:"Chuck Taylor, joueur puis vendeur, la fait adopter par les équipes : la première sneaker devenue universelle."},
{md:"01-01",date:"1977",y:1977,m:"Vans",n:"Old Skool",k:["old skool"],idee:"Paul Van Doren dessine une vague sur le côté, d’abord comme un simple gribouillis, et la garde.",pour:"La sidestripe est devenue la ligne la plus copiée du skate : un trait suffit à reconnaître la marque."},
{md:"01-01",date:"1968",y:1968,m:"Puma",n:"Suede",k:["suede"],idee:"Une tige en daim, une semelle fine, un profil bas : la chaussure de basket la plus simple possible.",pour:"Aux Jeux de 1968, Tommie Smith monte sur le podium avec : la Suede devient l’image d’un geste politique."},
{md:"01-01",date:"1982",y:1982,m:"New Balance",n:"990",k:["990"],idee:"Une running fabriquée aux États-Unis et vendue 100 dollars : le prix le plus élevé du marché.",pour:"La « dad shoe » est née là : une chaussure de père de famille devenue objet de mode quarante ans plus tard."},
{md:"01-01",date:"1989",y:1989,m:"New Balance",n:"550",k:["550"],idee:"Une chaussure de basket des années 80, sortie discrètement et oubliée pendant trente ans.",pour:"Relancée en 2020 avec Aimé Leon Dore, elle a remis New Balance au centre du vestiaire."},
{md:"01-01",date:"1993",y:1993,m:"Asics",n:"Gel-Kayano",k:["gel kayano","kayano"],idee:"Une stabilité maximale pour les coureurs qui pronation : le gel visible dans le talon.",pour:"Trente ans de versions plus tard, la Kayano est devenue la running la plus « mode » d’Asics."},
{md:"01-01",date:"1990",y:1990,m:"Asics",n:"Gel-Lyte III",k:["gel lyte iii"],idee:"Une languette fendue en deux pour ne pas irriter le dessus du pied : le split tongue.",pour:"La languette ouverte est devenue l’argument de collection : une pièce qu’on reconnaît de profil."},
{md:"01-01",date:"1981",y:1981,m:"Saucony",n:"Jazz",k:["jazz"],idee:"Une running légère avec une semelle triangulaire : le premier vrai succès de Saucony.",pour:"Elle a porté la marque pendant vingt ans avant de revenir par la mode et les collaborations."},
{md:"01-01",date:"1985",y:1985,m:"Reebok",n:"Club C",k:["club c"],idee:"Une chaussure de tennis en cuir, sans logo apparent, dessinée pour les clubs.",pour:"Le minimalisme des années 80 est redevenu une référence du vestiaire contemporain."},
{md:"01-01",date:"2013",y:2013,m:"Salomon",n:"XT-6",k:["xt 6"],idee:"Une chaussure de trail pour l’ultra : le châssis, les crampons, la maille technique.",pour:"Sortie du sentier, elle est devenue en 2020 la sneaker des villes : la performance comme style."},
{md:"01-01",date:"2014",y:2014,m:"Hoka",n:"Clifton",k:["clifton"],idee:"Une semelle démesurée et une chaussure légère : le maximum d’amorti sans le poids.",pour:"Le « max cushion » a changé la course à pied, puis la mode, qui a adopté la semelle haute."},
{md:"01-01",date:"1988",y:1988,m:"Jordan",n:"Air Jordan 3",k:["air jordan 3","jordan 3"],idee:"Tinker Hatfield sauve la ligne avec une tige en cuir, un imprimé éléphant et le premier Jumpman visible.",pour:"Le logo a remplacé le swoosh : la marque Jordan pouvait exister sans Nike sur le côté."},
{md:"01-01",date:"1989",y:1989,m:"Jordan",n:"Air Jordan 4",k:["air jordan 4","jordan 4"],idee:"Des ailettes de maintien et un filet sur le côté, pensés comme des éléments de protection.",pour:"Portée dans « Do the Right Thing » de Spike Lee, elle a fait entrer le basket dans le cinéma."},
{md:"01-01",date:"1995",y:1995,m:"Jordan",n:"Air Jordan 11",k:["air jordan 11","jordan 11"],idee:"Du cuir verni sur une chaussure de basket : une idée de tenue de soirée sur un parquet.",pour:"Le « Concord » est devenu la Jordan la plus portée hors du terrain, avec un costume."},
{md:"02-01",date:"février 2015",y:2015,m:"adidas",n:"Yeezy Boost 750",k:["yeezy 750"],idee:"Kanye West et adidas couvrent toute la semelle de Boost et laissent la chaussure quasi monochrome.",pour:"La première Yeezy a installé la sneaker lifestyle à semelle mousse et les files d’attente."},
{md:"01-01",date:"2017",y:2017,m:"Balenciaga",n:"Triple S",k:["triple s"],idee:"Trois semelles empilées et une tige en filet : une chaussure volontairement lourde et usée d’avance.",pour:"Le « chunky » est entré dans le luxe et a ouvert la voie aux sneakers massives des années 2020."},
{md:"01-01",date:"1967",y:1967,m:"Clarks",n:"Wallabee",k:["wallabee"],idee:"Une tige en daim cousue sur une semelle crêpe : la chaussure des îles, importée de l’artisanat.",pour:"Adoptée par le hip-hop new-yorkais dans les années 90, la Wallabee est devenue un classique de la rue."},
{md:"01-01",date:"1979",y:1979,m:"Birkenstock",n:"Boston",k:["boston"],idee:"La semelle liège d’une sandale, fermée en sabot : le confort orthopédique sans les lanières.",pour:"Le sabot est devenu la chaussure de bureau des créatifs, du laboratoire à la rue."},
{md:"01-01",date:"1992",y:1992,m:"The North Face",n:"Nuptse",k:["nuptse"],idee:"Une doudoune d’expédition à 700 cuin, coupée pour l’altitude.",pour:"Trente ans plus tard, elle se porte en ville par-dessus un sweat : l’équipement est devenu vêtement."},
{md:"01-01",date:"1973",y:1973,m:"Timberland",n:"6-Inch Boot",k:["6 inch","yellow boot"],idee:"Une botte de chantier étanche, en cuir nubuck et semelle crantée.",pour:"Adoptée par le hip-hop de New York au début des années 90, elle a changé le vocabulaire de la rue."}
];
function doyOf(d){return Math.floor((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(d.getFullYear(),0,0))/86400000)}
function mdDay(md){var p=md.split("-");return doyOf(new Date(2001,+p[0]-1,+p[1]))}
function paireDuJour(){
var now=new Date(),t=doyOf(now),p=null;
for(var i=0;i<PAIRES.length;i++){
var q=PAIRES[i];
if(q.exact&&mdDay(q.md)===t){p=q;break}
}
var anniv=!!p;
if(!p){var n=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000)%PAIRES.length;p=PAIRES[n]}
return {p:p,anniv:anniv};
}
function pairePromo(p){
var best=null;
D.forEach(function(x){
if(catOf(x)!=="chau")return;
var t=x._titleClean||cleanSearchStr((x.marque||"")+" "+(x.nom||""));
for(var i=0;i<p.k.length;i++){
if(t.indexOf(p.k[i])>=0){
if(!best||(x.remise||0)>(best.remise||0))best=x;
break;
}
}
});
return best;
}
function renderPaire(){
var sec=$("paireSec"),box=$("paire");
if(!sec||!box)return;
var r=paireDuJour(),p=r.p,x=pairePromo(p);
var vis;
if(x&&x.image){
vis='<div class="paire-vis"><img src="'+esc(thumb(x.image,700))+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"><span class="paire-deal">−'+x.remise+' %</span></div>';
}else{
vis='<div class="paire-vis paire-typo"><span>'+p.y+'</span><b>'+esc(p.m)+'</b></div>';
}
var act='<button type="button" class="btn ghost" onclick="homeFilter(\'chau\',\'sneaker\')">Les sneakers en promo</button>';
if(x)act='<button type="button" class="btn paire-go" data-l="'+esc(x.lien)+'">Voir la fiche · −'+x.remise+' %</button>'+act;
box.innerHTML='<div class="paire-txt"><p class="kicker">'+esc(p.m)+' · sortie en '+esc(p.date)+'</p>'+
'<h3 class="paire-n">'+esc(p.n)+'</h3>'+
'<div class="paire-cols"><div><h4>L’idée</h4><p>'+esc(p.idee)+'</p></div><div><h4>Ce qui reste</h4><p>'+esc(p.pour)+'</p></div></div>'+
'<div class="paire-act">'+act+'</div></div>'+vis;
var note=$("paireNote");
if(note)note.textContent=r.anniv?"anniversaire aujourd’hui":new Date().toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});
var b=box.querySelector(".paire-go");
if(b)b.addEventListener("click",function(){openSheet(b.getAttribute("data-l"))});
sec.hidden=false;
}

/* ---------- Descriptions écrites par le bot (data/descriptions.json) ---- */
var DESC=null,DESC_P=null;
function loadDescs(){
if(DESC_P)return DESC_P;
DESC_P=fetch("data/descriptions.json").then(function(r){return r.ok?r.json():{}}).then(function(j){DESC=(j&&j.items)||{};return DESC}).catch(function(){DESC={};return DESC});
return DESC_P;
}
function descOf(l){var v=DESC&&DESC[l];if(!v)return "";return typeof v==="string"?v:(v.d||"")}
function motBlockHtml(x){
return '<div class="mot" id="shMot" hidden></div>';
}
function paintMot(l){
var paint=function(){
var e=$("shMot");
if(!e||cur!==l)return;
var d=descOf(l);
if(!d){e.hidden=true;e.innerHTML="";return}
e.innerHTML='<p class="mot-k">Le mot du radar</p><p class="mot-p">'+esc(d)+'</p>';
e.hidden=false;
};
if(DESC)paint();else loadDescs().then(paint);
}

function cardHtml(x){
var fv=FAV[x.lien];
var tags="";
if(NEWS[x.lien])tags+='<span class="tag tn">NOUVEAU</span>';
if(x.gone)tags+='<span class="tag tg">PLUS EN PROMO</span>';
else{
if(isDrop(x))tags+='<span class="tag td">↓ −'+f(x.prec-x.prix)+'</span>';
if(fv&&fv.prix-x.prix>0.01)tags+='<span class="tag td">↓ −'+f(fv.prix-x.prix)+'</span>';
if(x._alt)tags+=x._best?'<span class="tag tb">MEILLEUR PRIX</span>':'<span class="tag tg">MOINS CHER AILLEURS</span>';
if(x._grpN>1)tags+='<span class="tag tb">'+x._grpN+' BOUTIQUES</span>';
if(WATCH[x.lien])tags+='<span class="tag tw">SURVEILLÉ'+(BAISSES[x.lien]?' ↓':'')+'</span>';
if(x.inf)tags+='<span class="tag tg">PRIX BARRÉ ?</span>';
else if(catOf(x)!=="chau"&&x.pmin&&x.pmin<x.prix-0.5&&!isDrop(x))tags+='<span class="tag tg">DÉJÀ À '+f(x.pmin)+'</span>';
}
tags+='<span class="tag tag-low" hidden></span>';
var uSizes=uniqueRawSizes(x);
var alt=esc(((x.marque||"")+" "+(x.nom||"")).trim());
var img=x.image?'<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="'+esc(thumb(x.image))+'" data-o="'+esc(x.image)+'" alt="'+alt+'" onerror="if(this.dataset.o&&this.src!==this.dataset.o){this.src=this.dataset.o;this.dataset.o=\'\'}else{this.style.visibility=\'hidden\'}">':'<div class="ph"></div>';
var href=/^https?:\/\//.test(x.lien)?esc(x.lien):"#";
/* L’image et le texte gardent l’ouverture de la fiche (comportement JS) ;
   le bouton « Voir l’offre » est un vrai lien boutique, avec l’affiliation
   intacte, et ouvre un nouvel onglet. */
return '<div class="card'+(x.gone?" gone":"")+'" data-l="'+esc(x.lien)+'" title="Remise −'+x.remise+' % · '+esc(priceRangeLabel(x))+' · '+esc(x.boutique)+'"><button class="fav'+(fv?" on":"")+'" data-l="'+esc(x.lien)+'" aria-label="Favori">'+(fv?"♥":"♡")+'</button><a class="cardlink" href="'+href+'" target="_blank" rel="noopener" aria-label="Voir la fiche : '+alt+'">'+(x.gone?"":'<span class="pct">−'+x.remise+' %</span>')+img+'</a><div class="in"><div class="b">'+esc(x.marque)+" · "+esc(x.boutique)+'</div><div class="t">'+esc(x.nom)+'</div>'+sigLine(x)+'<div><span class="now">'+priceRangeLabel(x)+'</span><span class="old">'+f(x.ancien_prix)+'</span></div><div class="s">'+esc(uSizes.join(", "))+'</div>'+tags+'<a class="offer" href="'+href+'" target="_blank" rel="noopener">Voir l’offre ↗</a></div></div>';
}

function render(){
var shown=L.slice(0,PER);
shownN=shown.length;
var parts=[];
if(CAT!=="all")parts.push(CL[CAT]);
if(TYPE!=="all")parts.push(TY_NAME[TYPE]||TYPE);
if(GEN!=="all")parts.push(GEN_NAMES[GEN]);
if($("boutique").value)parts.push($("boutique").value);
if(Object.keys(BR).length)parts.push(Object.keys(BR).length+" marque"+(Object.keys(BR).length>1?"s":""));
if(onlyFav)parts.push("Favoris");
if(onlyNew)parts.push("Nouveautés");
if(onlyDrop)parts.push("Baisses");
if(onlyTop)parts.push("Top 30");
if(onlyRE)parts.push("La Réunion");
if(onlyVisite)parts.push("Baissé depuis votre visite");
if(onlyWatch)parts.push("Surveillés");
var note="";
if(Object.keys(SZ).length)note=" · articles sans taille indiquée masqués";
if(onlyFav&&!L.length)note=" · touchez ♡ sur un article pour l’ajouter";
if(onlyVisite&&VISITE_T)note=" · depuis le "+new Date(VISITE_T).toLocaleDateString("fr-FR");
if(RELAX)note=" · aucun résultat exact, voici les plus proches";
$("n").textContent=L.length+" article"+(L.length>1?"s":"")+(parts.length?" · "+parts.join(" · "):"")+note;
updRes();
$("g").innerHTML=shown.map(function(x){return cardHtml(x)}).join("");
setMore();
initTraveller();
annotateBasSuivi();
}
function setMore(){
var rest=L.length-shownN;
$("moreWrap").innerHTML=rest>0?'<div id="sentinel" class="sentinel">Chargement…</div>':"";
watch();
}
function more(){
if(shownN>=L.length)return;
var next=L.slice(shownN,shownN+PER);
$("g").insertAdjacentHTML("beforeend",next.map(function(x){return cardHtml(x)}).join(""));
shownN+=next.length;
setMore();
annotateBasSuivi();
}
function watch(){
var s=$("sentinel");
if(!s)return;
if(!("IntersectionObserver" in window)){
s.outerHTML='<button class="more" onclick="more()">Voir plus</button>';
return;
}
if(!io)io=new IntersectionObserver(function(en){if(en[0].isIntersecting)more()},{rootMargin:"1200px"});
io.disconnect();
io.observe(s);
}
function toggleFavL(l){
if(!l)return;
if(FAV[l]){delete FAV[l]}
else if(M[l]){FAV[l]=Object.assign({},M[l])}
ls("fav",FAV);favCount();updNewsAndFavBubble();
}
function syncFavs(){
Array.prototype.forEach.call(document.querySelectorAll("#g .fav"),function(b){
var on=!!FAV[b.getAttribute("data-l")];
b.className="fav"+(on?" on":"");
b.textContent=on?"♥":"♡";
});
}
function alertName(F){
var p=[];
if(F.q)p.push(F.q);
if(F.cat!=="all")p.push(CL[F.cat]);
if(F.type&&F.type!=="all")p.push(TY_NAME[F.type]||F.type);
if(F.gen&&F.gen!=="all")p.push(GEN_NAMES[F.gen]||F.gen);
if(F.br.length)p.push(F.br.map(function(k){return BRN[k]||k}).join("/"));
if(F.sz.length)p.push("taille "+F.sz.join("/"));
if(F.b)p.push(F.b);
if(F.pm!=null)p.push("≤ "+F.pm+" €");
if(F.r)p.push("−"+F.r+" %+");
if(F.re)p.push("La Réunion");
return p.length?p.join(" · "):"Toutes les promos";
}
function updBell(){
var A=ls("alerts")||[];
var n=0;
A.forEach(function(a){
D.forEach(function(x){if((NEWS[x.lien]||isDrop(x))&&pass(x,a.f))n++});
});
$("cBell").textContent="Alertes"+(n?" ("+n+")":"");
$("cBell").className="fbtn"+(n?" on":"");
}
function saveAlert(){
var A=ls("alerts")||[];
var btn=$("cSave");
if(A.length>=10){if(btn)btn.textContent="10 alertes max";return}
var F=curF();
A.push({name:alertName(F),f:F});
ls("alerts",A);
updBell();
if(btn){
btn.textContent="Alerte enregistrée ✓";
setTimeout(function(){btn.textContent="Enregistrer cette recherche"},2000);
}
}
function openAlerts(){
var A=ls("alerts")||[];
var h='<div class="sh-t">Mes alertes</div>';
if(!A.length)h+='<div class="s">Aucune alerte enregistrée.</div>';
A.forEach(function(a,i){
var tot=0,nw=0;
D.forEach(function(x){if(pass(x,a.f)){tot++;if(NEWS[x.lien]||isDrop(x))nw++}});
h+='<div class="alrt"><div class="al-t">'+esc(a.name)+'</div><div class="s">'+tot+' article'+(tot>1?"s":"")+(nw?' · <b>'+nw+' nouveau'+(nw>1?"x":"")+' ou en baisse</b>':'')+'</div><div class="sh-act"><button class="go al-go" data-i="'+i+'">Voir</button><button class="fbtn al-del" data-i="'+i+'">Supprimer</button></div></div>';
});
/* Emplacement prévu pour la veille : veille.js le remplit s'il est chargé. */
h+='<div id="veilleSlot"></div>';
cur=null;pickedSize="";
$("shBody").innerHTML=h;
$("shBody").scrollTop=0;
showSheet("Mes alertes");
if(window.Veille&&window.Veille.majAlertes)window.Veille.majAlertes();
}

function openShops(){
var counts={},shops=[];
D.forEach(function(x){if(shops.indexOf(x.boutique)<0)shops.push(x.boutique);counts[x.boutique]=(counts[x.boutique]||0)+1});
shops.sort(function(a,b){return (counts[b]||0)-(counts[a]||0)});
var curB=$("boutique").value;
var h='<div class="sh-t">Boutiques</div><div class="s">Choisir une boutique, ou toutes.</div><div class="shop-list">';
h+='<button type="button" class="shop-row'+(curB?"":" on")+'" data-shop=""><span>Toutes les boutiques</span><b>'+D.length+'</b></button>';
shops.forEach(function(b){
h+='<button type="button" class="shop-row'+(curB===b?" on":"")+'" data-shop="'+esc(b)+'"><span>'+esc(b)+'</span><b>'+(counts[b]||0)+'</b></button>';
});
h+='</div>';
cur=null;pickedSize="";
$("shBody").innerHTML=h;
$("shBody").scrollTop=0;
showSheet("Boutiques");
}

/* ---------- Styles : urbain, luxe, habillé, classique ------------------
   Un article n'a pas de « style » déclaré par la boutique : on le déduit de
   la marque, du type et des mots du titre. Quatre familles seulement, pour ne
   pas découper le catalogue en miettes. La règle est lisible et assumée ;
   elle sert à proposer, pas à étiqueter les gens. */
var STYLES=[["urbain","Urbain"],["luxe","Luxe"],["habille","Habillé"],["classique","Classique"]];
var STY_NAME={urbain:"Urbain",luxe:"Luxe",habille:"Habillé",classique:"Classique"};
var STY_LUXE={"balenciaga":1,"dior":1,"louis vuitton":1,"gucci":1,"prada":1,"lanvin":1,"burberry":1,"ami paris":1,"acne studios":1,"jacquemus":1,"off-white":1,"amiri":1,"palm angels":1,"casablanca":1,"stone island":1,"cp company":1,"a.p.c.":1,"damson madder":1,"peachy den":1,"mki":1,"kardo":1,"entire studios":1};
var STY_CLASSIQUE={"levi's":1,"levis":1,"clarks":1,"barbour":1,"converse":1,"vans":1,"lacoste":1,"ralph lauren":1,"tommy hilfiger":1,"new balance":1};
var STY_HABILLE=/\b(blazer|costume|trench|derby|derbies|mocassin|mocassins|loafer|loafers|richelieu|chemise|chemises|oxford|pull|pulls|maille|cardigan)\b/;
var STY_CLASSIQUE_TXT=/\b(polo|501|samba|gazelle|stan smith|chuck|wallabee|desert boot|club c|air force 1|oxford)\b/;
function styleOf(x){
if(x._sty)return x._sty;
var b=bkey(x);
var txt=(x.nom||"")+" "+((x.cat||[]).join(" "));
var n=cleanSearchStr(txt);
var ty=typeOf(x);
var s="urbain";
if(STY_LUXE[b]||/\b(balenciaga|dior|vuitton|gucci|prada|lanvin|burberry|jacquemus|acne studios|ami paris)\b/.test(n))s="luxe";
else if(STY_HABILLE.test(n)||ty==="ville"||ty==="chemise"||ty==="pull"||(ty==="manteau"&&!/\b(puffer|doudoune|nuptse)\b/.test(n)))s="habille";
else if(STY_CLASSIQUE[b]||STY_CLASSIQUE_TXT.test(n)||ty==="polo")s="classique";
x._sty=s;
return s;
}
function styleCounts(k){
var n=0;
D.forEach(function(x){if(styleOf(x)===k)n++});
return n;
}
function firstImgStyle(k){
for(var i=0;i<D.length;i++){var x=D[i];if(x.image&&styleOf(x)===k)return x.image}
return "";
}
function renderStyleTiles(){
var el=$("styleTiles");
if(!el)return;
el.innerHTML=STYLES.map(function(s){
var k=s[0],n=styleCounts(k),img=firstImgStyle(k);
return '<button type="button" class="tile'+(STYL===k?" on":"")+'" data-sty="'+k+'" aria-pressed="'+(STYL===k)+'">'+
(img?'<img src="'+esc(thumb(img,300))+'" alt="" loading="lazy" decoding="async">':"")+
'<span>'+esc(s[1])+'<em>'+n+' articles</em></span></button>';
}).join("");
}
function homeStyle(k){
TYPE_MORE=false;
applyF({q:"",cat:"all",type:"all",gen:"all",b:"",r:0,pm:null,sz:[],br:[],re:false,styl:k});
$("tri").value="remise";
goResults();
}

/* ---------- Repris pour vous : les fiches consultées ------------------
   La liste des dernières fiches ouvertes reste dans le navigateur, rien
   n'est envoyé. On en tire des pièces qui complètent la tenue plutôt que des
   copies de ce qui vient d'être vu : c'est plus utile quand on cherche une
   idée que quand on sait déjà quoi acheter. */
function vusList(){
var a=ls("vus");
if(!Array.isArray(a))return [];
var seen={},out=[];
a.forEach(function(l){if(M[l]&&!seen[l]){seen[l]=1;out.push(l)}});
return out;
}
function noterVu(l){
if(!l||!M[l])return;
var a=vusList().filter(function(x){return x!==l});
a.unshift(l);
ls("vus",a.slice(0,20));
}
function viderVus(){
ls("vus",[]);
renderPourVous();
}
var COMPL={
sneaker:["pantalon","sweat","tshirt","veste"],
botte:["pantalon","sweat","veste","manteau"],
sandale:["short","pantalon","tshirt"],
ville:["pantalon","chemise","pull","veste"],
chausson:["pantalon","sweat","short"],
sweat:["pantalon","sneaker","veste","tshirt"],
tshirt:["pantalon","sweat","veste","sneaker"],
chemise:["pantalon","veste","tshirt","sneaker"],
pull:["pantalon","chemise","sneaker"],
veste:["tshirt","sweat","pantalon","sneaker"],
manteau:["sweat","pantalon","sneaker","couvre-chef"],
pantalon:["sweat","tshirt","sneaker","veste"],
short:["tshirt","sneaker","couvre-chef"],
survetement:["tshirt","sneaker","couvre-chef"],
"robe-jupe":["veste","sneaker","sac"],
sac:["sweat","sneaker","tshirt","couvre-chef"],
"couvre-chef":["sweat","tshirt","sneaker"],
accessoire:["sweat","tshirt","sneaker"]
};
function typeLabelOf(x){return TY_NAME[typeOf(x)]||typeOf(x)}
function complementsFor(x,n){
var ty=typeOf(x);
var want=COMPL[ty]||["sneaker","sweat","pantalon","tshirt"];
var out=[],seen={};
D.forEach(function(y){
if(y.lien===x.lien||!y.image||seen[y.lien])return;
var t=typeOf(y),i=want.indexOf(t);
if(i<0)return;
seen[y.lien]=1;
out.push({x:y,score:(i===0?2:1)+(bkey(y)===bkey(x)?1.5:0)+(y.remise||0)/60});
});
out.sort(function(a,b){return b.score-a.score});
return out.slice(0,n||4);
}
function suggestHtml(x){
var list=complementsFor(x,4);
if(!list.length)return "";
return '<div class="same sugg" id="shSugg"><div class="same-h"><strong class="lbl" style="margin:0">Compléter la tenue</strong><span>avec cette pièce</span></div><div class="same-list">'+
list.map(function(o){
var y=o.x;
return '<button type="button" class="same-item" data-l="'+esc(y.lien)+'"><img src="'+esc(thumb(y.image,120))+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"><span class="same-in"><b>'+esc(y.nom)+'</b><em>'+esc(typeLabelOf(y))+" · "+f(shoePriceBounds(y).min)+" · −"+y.remise+' %</em></span></button>';
}).join("")+'</div></div>';
}
function pourVousList(n){
var vus=vusList().slice(0,6);
if(!vus.length)return [];
var seen={};
vus.forEach(function(l){seen[l]=1});
var sc={},why={},items={};
vus.forEach(function(l,vi){
var v=M[l];
if(!v)return;
var w=1/(1+vi*0.4);
var comp=COMPL[typeOf(v)]||[];
D.forEach(function(y){
if(!y.image||seen[y.lien])return;
var t=typeOf(y),s=0,r="";
if(bkey(y)===bkey(v)){s+=5;r="Même marque"}
if(t===typeOf(v)){s+=2.5;if(!r)r="Même famille · "+typeLabelOf(y)}
var i=comp.indexOf(t);
if(i>=0){s+=i===0?4:2.5;if(!r)r="S’accorde avec des "+typeLabelOf(v).toLowerCase()}
if(styleOf(y)===styleOf(v))s+=1.5;
if(y.remise>=30)s+=1;
s*=w;
if(s<=0)return;
sc[y.lien]=(sc[y.lien]||0)+s;
items[y.lien]=y;
if(!why[y.lien]&&r)why[y.lien]=r;
});
});
var sorted=Object.keys(sc).sort(function(a,b){return sc[b]-sc[a]});
/* Deux pièces par marque au maximum : huit variantes de la même maison
   ressemblent à un rayon, pas à un conseil. */
var lim={},list=[];
sorted.forEach(function(l){
var b=bkey(items[l]);
lim[b]=(lim[b]||0)+1;
if(lim[b]<=2)list.push(l);
});
list=list.slice(0,n||8);
return list.map(function(l){return {x:items[l],why:why[l]}});
}
function renderPourVous(){
var sec=$("pourVousSec"),el=$("pourVous");
if(!sec||!el)return;
var vus=vusList();
if(!vus.length){sec.hidden=true;el.innerHTML="";return}
var list=pourVousList(8);
if(!list.length){sec.hidden=true;el.innerHTML="";return}
var note=$("pvNote");
var nv=Math.min(vus.length,6);
if(note)note.textContent="d’après "+(nv===1?"votre dernière fiche ouverte":"vos "+nv+" dernières fiches ouvertes")+" · rien n’est envoyé";
el.innerHTML=list.map(function(o){
var y=o.x;
return '<button type="button" class="trend-item" data-l="'+esc(y.lien)+'">'+
'<span class="trend-img"><img src="'+esc(thumb(y.image,420))+'" alt="'+esc((y.marque||"")+" "+(y.nom||""))+'" loading="lazy" decoding="async" referrerpolicy="no-referrer"><span class="trend-badge">−'+y.remise+' %</span></span>'+
'<span class="trend-in"><span class="trend-b">'+esc(y.marque)+" · "+esc(y.boutique)+'</span><span class="trend-t">'+esc(y.nom)+'</span>'+
'<span class="trend-p"><b>'+f(shoePriceBounds(y).min)+'</b><s>'+f(y.ancien_prix)+'</s></span>'+
'<span class="trend-go">'+esc(o.why||"dans le même esprit")+' ↗</span></span></button>';
}).join("");
sec.hidden=false;
sec.classList.add("in");
}
