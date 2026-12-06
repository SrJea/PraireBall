// Eventos reales adaptados al juego. Identificadores estables para las partidas guardadas.
export const CALENDARS = {
  pool: [
    { id: 'pradera', name: 'APA 8-Ball Classic', formerName: 'Abierto de la Pradera', mode: 'eightBall', tier: 'challenger', size: 16, city: 'Las Vegas' },
    { id: 'primavera9', name: 'UK Open Pool Championship', formerName: 'Copa 9 Bolas de Primavera', mode: 'nineBall', tier: 'open', size: 16, city: 'Reino Unido' },
    { id: 'heymasters', name: 'World Heyball Masters', formerName: 'Masters de Heyball', mode: 'heyball', tier: 'open', size: 16, city: 'Qinhuangdao' },
    { id: 'clasico8', name: 'WPA World 8-Ball Championship', formerName: 'Clásico del 8', mode: 'eightBall', tier: 'major', size: 16, city: 'Internacional' },
    { id: 'desafio9', name: 'US Open Pool Championship', formerName: 'Desafío Nueve', mode: 'nineBall', tier: 'challenger', size: 16, city: 'Estados Unidos' },
    { id: 'otono', name: 'European Pool Championships · 8-Ball', formerName: 'Gran Premio de Otoño', mode: 'eightBall', tier: 'open', size: 16, city: 'Europa' },
    { id: 'heycopa', name: 'WPA Heyball World Championship', formerName: 'Gran Copa de Heyball', mode: 'heyball', tier: 'major', size: 16, city: 'Internacional' },
    { id: 'mundial9', name: 'World Pool Championship', formerName: 'Campeonato del Mundo', mode: 'nineBall', tier: 'world', size: 16, city: 'Internacional' },
    { id: 'finales', name: 'APA 8-Ball World Championship', formerName: 'Finales del Tour', mode: 'eightBall', tier: 'finals', size: 8, city: 'Las Vegas' },
  ],
  snooker: [
    { id: 'madriguera', name: 'UK Championship', formerName: 'Clásico de la Madriguera', mode: 'snooker6', tier: 'challenger', size: 16, city: 'York' },
    { id: 'altas', name: 'Scottish Open', formerName: 'Open de las Tierras Altas', mode: 'snooker6', tier: 'open', size: 16, city: 'Edimburgo' },
    { id: 'norte', name: 'Players Championship', formerName: 'Trofeo del Norte', mode: 'snooker6', tier: 'open', size: 16, city: 'Telford' },
    { id: 'masters', name: 'Masters', formerName: 'Masters de Invierno', mode: 'snooker15', tier: 'major', size: 16, city: 'Londres' },
    { id: 'seisrojas', name: 'Six Red World Championship', formerName: 'Copa de las Seis Rojas', mode: 'snooker6', tier: 'challenger', size: 16, city: 'Bangkok' },
    { id: 'dorado', name: 'German Masters', formerName: 'Gran Premio Dorado', mode: 'snooker6', tier: 'open', size: 16, city: 'Berlín' },
    { id: 'internacional', name: 'International Championship', formerName: 'Campeonato Internacional', mode: 'snooker15', tier: 'major', size: 16, city: 'Nankín' },
    { id: 'mundial', name: 'World Snooker Championship', formerName: 'Campeonato del Mundo', mode: 'snooker15', tier: 'world', size: 16, city: 'Sheffield' },
    { id: 'finales', name: 'Tour Championship', formerName: 'Finales del Tour', mode: 'snooker6', tier: 'finals', size: 8, city: 'Manchester' },
  ],
};

export const COLLAB_CUPS = [
  { id:'cup-chiikawa', name:'Copa Chiikawa', family:'Chiikawa', theme:'chiikawa', mode:'eightBall', size:8, accent:'#f6b9d1', emblem:'✿', motto:'Pequeños amigos. Grandes partidas.' },
  { id:'cup-azumanga', name:'Copa Azumanga Daioh', family:'Azumanga Daioh', theme:'azumanga', mode:'snooker6', size:8, accent:'#f4c578', emblem:'★', motto:'Después de clase, empieza el torneo.' },
  { id:'cup-ye', name:'Copa Ye', family:'Ye', theme:'ye', mode:'nineBall', size:16, accent:'#ce9272', emblem:'YE', motto:'El ritmo lo marca la mesa.' },
  { id:'cup-balenciaga', name:'Balenciaga Open', family:'Balenciaga', theme:'balenciaga', mode:'eightBall', size:16, accent:'#dce4ec', emblem:'B', motto:'Precisión de alta costura.' },
  { id:'cup-vetements', name:'Vetements Invitational', family:'Vetements', theme:'vetements', mode:'nineBall', size:16, accent:'#e4ee68', emblem:'V', motto:'Fuera del uniforme.' },
  { id:'cup-undercover', name:'Undercover Masters', family:'Undercover', theme:'undercover', mode:'heyball', size:16, accent:'#e593ab', emblem:'U', motto:'Caos en calma. Control en la mesa.' },
  { id:'cup-raf-simons', name:'Raf Simons Archive Cup', family:'Raf Simons', theme:'raf-simons', mode:'snooker15', size:8, accent:'#91b5ff', emblem:'RS', motto:'Una nueva pieza para tu archivo.' },
].map(cup => ({...cup, tier:'major', city:'Edición temática', collab:true}));

// Solo actualiza etiquetas; conserva cuadros, resultados, premios e identificadores.
export function refreshTournamentNames(state) {
  const events=Object.values(CALENDARS).flat();
  for(const def of state.customCalendar || []) {
    const current=events.find(e=>e.id===def.id && e.mode===def.mode);
    if(current) { def.name=current.name; def.city=current.city; }
  }
  for(const record of [...(state.trophies || []), ...(state.history || [])]) {
    const current=events.find(e=>e.formerName===record.event && e.mode===record.mode);
    if(current) record.event=current.name;
  }
  return state;
}
