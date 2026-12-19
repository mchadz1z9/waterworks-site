/* Movies on Arcade Rivals. Only films that are free and legal to show:
   Blender Studio open movies (Creative Commons, on Blender's own YouTube channel),
   public-domain classic cartoons (from the Internet Archive), and our own Rival Studios originals. */
window.RRMOVIES={
  originals:[
    {id:'rffl',t:'Rival Force: Final Level · Chapter 1',d:'Vortan the Collector comes for Volt City\'s heart. Realistic 3D (city models CC0 from Poly Haven, characters/animations from Mixamo via three.js examples). More chapters coming!',len:'3 min',page:'rivalforce?ep=fl',bg:'linear-gradient(135deg,#0c0a09,#9a3412 55%,#f59e0b)',ic:'🌌',isNew:1},
    {id:'rf1',t:'Rival Force · Episode 1: The Glitch King',d:'Four heroes. One glitched-out villain. The first Rival Studios movie.',len:'4 min',page:'rivalforce?ep=1',bg:'linear-gradient(135deg,#1e1b4b,#7c3aed 55%,#f43f5e)',ic:'⚡',isNew:1}
  ],
  free:[
    {id:'bbb',yt:'aqz-KE-bpKQ',t:'Big Buck Bunny',d:'A giant gentle bunny gets his revenge on three bullies.',len:'10 min'},
    {id:'cam2',yt:'Z4C82eyhwgU',t:'Caminandes 2: Gran Dillama',d:'A llama really, really wants to get past a fence.',len:'2 min'},
    {id:'cam3',yt:'SkVqJ1SGeL0',t:'Caminandes 3: Llamigos',d:'Koro the llama meets a penguin who wants his berries.',len:'3 min'},
    {id:'wing',yt:'u9lj-c29dxI',t:'Wing It!',d:'A cat and a dog try to build a rocket in a barn.',len:'4 min'},
    {id:'coffee',yt:'PVGeM40dABA',t:'Coffee Run',d:'A wild, fast ride fuelled by way too much coffee.',len:'3 min'},
    {id:'spring',yt:'WhWc3b3KhnY',t:'Spring',d:'A shepherd girl and her dog face ancient spirits to bring back spring.',len:'8 min'},
    {id:'agent',yt:'mN0zPOpADL4',t:'Agent 327: Operation Barbershop',d:'A secret agent goes undercover in a very strange barbershop.',len:'4 min'},
    {id:'sintel',yt:'eRsGyueVLvQ',t:'Sintel',d:'A girl searches the world for her baby dragon. A bit sad!',len:'15 min'},
    {id:'ele',yt:'TLkA0RELQ1g',t:'Elephants Dream',d:'Two people explore a weird giant machine world. The very first open movie.',len:'11 min'}
  ],
  classic:[
    {id:'sm1',ia:'superman_1941',t:'Superman (1941)',d:'The first ever Superman cartoon: a mad scientist with an electric ray.',len:'10 min'},
    {id:'sm2',ia:'superman_the_mechanical_monsters',t:'Superman: The Mechanical Monsters',d:'Giant flying robots rob the city.',len:'10 min'},
    {id:'sm3',ia:'superman_electric_earthquake',t:'Superman: Electric Earthquake',d:'A villain tries to shake the whole city down.',len:'9 min'},
    {id:'sm4',ia:'superman_arctic_giant',t:'Superman: The Arctic Giant',d:'A frozen dinosaur wakes up in the museum.',len:'8 min'},
    {id:'sm5',ia:'superman_bulleteers',t:'Superman: The Bulleteers',d:'A rocket car smashes through the city.',len:'8 min'},
    {id:'sm6',ia:'superman_volcano',t:'Superman: Volcano',d:'A volcano erupts right next to town.',len:'8 min'},
    {id:'sw',ia:'steamboat-willie_1928',t:'Steamboat Willie (1928)',d:'A famous mouse steers a steamboat and makes music with everything.',len:'8 min'},
    {id:'pp1',ia:'popeye_shuteye_popeye',t:'Shuteye Popeye',d:'Popeye just wants to sleep. A mouse has other plans.',len:'6 min'},
    {id:'pp2',ia:'popeye_private_eye_popeye',t:'Private Eye Popeye',d:'Popeye guards a giant jewel from a sneaky thief.',len:'6 min'},
    {id:'pp3',ia:'popeye_taxi-turvey',t:'Popeye: Taxi-Turvy',d:'Popeye drives a taxi. Chaos follows.',len:'6 min'}
  ]
};
RRMOVIES.poster=m=>m.yt?'https://i.ytimg.com/vi/'+m.yt+'/hqdefault.jpg':m.ia?'https://archive.org/services/img/'+m.ia:'';
RRMOVIES.embed=m=>m.yt?'https://www.youtube-nocookie.com/embed/'+m.yt+'?autoplay=1&rel=0&modestbranding=1':'https://archive.org/embed/'+m.ia+'?autoplay=1';
