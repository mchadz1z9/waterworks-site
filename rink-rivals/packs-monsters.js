/* Rival Monsters: original creature cards for Pack Rip (our own monsters, not from any other game).
   Each line evolves in 3 stages. Stage 3 also comes as Holo and Shiny cards, plus 6 Mythic monsters. */
(function(){
const T={fire:['🔥','Fire','#f97316','#7c2d12'],water:['💧','Water','#38bdf8','#1e3a8a'],leaf:['🌿','Leaf','#4ade80','#14532d'],volt:['⚡','Volt','#facc15','#854d0e'],
  stone:['🪨','Stone','#a8a29e','#44403c'],frost:['❄️','Frost','#a5f3fc','#0e7490'],shadow:['🌑','Shadow','#a78bfa','#1e1b4b'],sky:['🌪️','Sky','#c7d2fe','#3730a3']};
const MOVES={fire:['Ember Flick','Flame Rush','Inferno Crash'],water:['Bubble Pop','Tidal Slam','Abyss Surge'],leaf:['Vine Whip','Petal Storm','Forest Fury'],volt:['Spark Zap','Volt Dash','Thunder Crown'],
  stone:['Pebble Toss','Rock Smash','Quake Breaker'],frost:['Chill Bite','Ice Shard','Blizzard Roar'],shadow:['Shade Poke','Night Slash','Eclipse Wave'],sky:['Gust','Cyclone Dive','Tempest Wing']};
const LINES={fire:[['🦎','Embit','Cindrake','Infernox'],['🐕','Pyropup','Blazehound','Magmastiff'],['🐱','Sparkit','Flarelynx','Solarion']],
  water:[['🐟','Drizzlet','Tidalfin','Abyssquale'],['🦆','Bubbuck','Splashbill','Torrentusk'],['🐢','Shellbo','Coralisk','Krakenshell']],
  leaf:[['🌱','Sproutle','Vinekin','Thornarch'],['🐻','Mossnut','Barkbear','Oakolossus'],['🦋','Petalfly','Bloomoth','Floravane']],
  volt:[['🦔','Zaplet','Voltquill','Thundrake'],['🐞','Boltbug','Circuitick','Megavolt'],['🐯','Staticat','Joltiger','Stormane']],
  stone:[['🐏','Pebblit','Rockram','Granitaur'],['🐗','Gravelhog','Quarrok','Terradon'],['💎','Crystump','Shardling','Prismolith']],
  frost:[['🐻‍❄️','Flurrby','Snowpaw','Glaciursa'],['🐺','Icicub','Frostfang','Blizzwolf'],['🐧','Chillpeng','Hailbeak','Auroraptor']],
  shadow:[['🦇','Gloomit','Duskwing','Nocturion'],['🦊','Spookle','Phantail','Wraithfox'],['🐍','Murkling','Umbrasnake','Eclipsor']],
  sky:[['🦅','Featherling','Galehawk','Tempestalon'],['🐑','Puffcloud','Nimbusheep','Cumulord'],['🐉','Breezeel','Zephyrray','Skyleviathan']]};
const M=[]; let no=1;
for(const [t,lines] of Object.entries(LINES)) lines.forEach((L,li)=>{ for(let s=0;s<3;s++){ const hp=[50,90,140][s]+((no*7)%4)*10, pw=[20,50,90][s]+((no*3)%3)*10;
  const base={no:no++,type:t,emo:L[0],name:L[s+1],stage:s+1,from:s?L[s]:'',hp,move:MOVES[t][s],pw};
  M.push({...base,rar:s,v:''}); if(s===2){ M.push({...base,rar:3,v:'holo',hp:hp+20}); M.push({...base,rar:4,v:'shiny',hp:hp+30,pw:pw+20}); } } });
for(const [emo,name,t,move] of [['⏳','Chronodra','sky','Time Fracture'],['🐦‍🔥','Novaphoenix','fire','Supernova'],['🌊','Leviacrest','water','Ocean King'],['🌳','Gaiaroot','leaf','World Tree'],['🕳️','Voidmaw','shadow','Black Hole'],['✨','Aetherion','volt','Starfall']])
  M.push({no:no++,type:t,emo,name,stage:'Mythic',from:'',hp:220,move,pw:200,rar:5,v:'mythic'});
window.PACKMON={TYPES:T,LIST:M,RAR:['Common','Uncommon','Rare','Holo Rare','Shiny','Mythic']};
})();
