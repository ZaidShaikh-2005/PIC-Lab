// PCB references differ from the Proteus references. Keep that translation explicit.
export const dipMap = {SW14:'DSW1', SW20:'DSW2', SW24:'DSW3'};
export const buttonMap = {SW1:72, SW15:38, SW16:18, SW17:21, SW18:24};
// SW19 is wired to /RC3 in the PCB export, but the Proteus fourth button is RE2.
// There is no RC3 pin on the supplied PIC18F4550 footprint. Do not fake this mapping.
export const unmappedButtons = {SW19:'The PCB connects SW19 through R31 to /RC3, which is not connected to the PIC18F4550 footprint. The Proteus fourth button uses RE2. The Instruments view exposes the schematic-only RE2 input.'};
export const jumperMap = {JP1:'JP1', JP2:'JP2', JP3:'JP3', JP5:'JP5', JP6:'JP4'};
export const experimentMap = {blink:'led-blink',lcd:'lcd-hello',adc:'adc-pot',pwm:'pwm-10khz'};
export function keypadMap(pcb, netlist) {
  const result={};
  const normalize=n=>n?.replace(/^\//,'');
  for(const c of pcb.components.filter(c=>c.value==='SW_Push')) {
    const nets=c.pads.map(p=>normalize(p.net)).sort();
    if(!nets.every(n=>n?.startsWith('DIP.')))continue;
    const match=netlist.components.find(s=>s.symbol==='BUTTON'&&s.pins.map(p=>p.net).sort().join('|')===nets.join('|'));
    if(match)result[c.ref]=match.id;
  }
  return result;
}
export const setups = {
 'led-blink': {title:'LED bank blink',detail:'D5–D12 respond to PORTB. Click SW14 to change individual LED connections.',refs:['SW14','D5','D6','D7','D8','D9','D10','D11','D12']},
 'buttons-leds': {title:'Buttons → LEDs',detail:'Hold SW16–SW18 on the board to drive D5–D7. SW19 has a PCB wiring mismatch; click it for an inline note.',refs:['SW16','SW17','SW18','SW19','SW14','D5','D6','D7']},
 'lcd-hello': {title:'LCD display',detail:'The real DS1 display shows the firmware output. SW20 connects data; SW24 connects control lines.',refs:['DS1','SW20','SW24']},
 'adc-pot': {title:'ADC potentiometer',detail:'Adjust R6 on the board. JP2 connects it to RA5 / AN4; the LEDs show the converted value.',refs:['R6','JP2','SW14','D5','D6','D7','D8','D9','D10','D11','D12']},
 'keypad-row-scan': {title:'Keypad scan',detail:'Press the physical keypad switches. Their DIP row and column nets are matched to the Proteus circuit.',refs:Array.from({length:12},(_,i)=>'SW'+(i+2)).concat(['DS1','SW20','SW24'])},
 'pwm-10khz': {title:'PWM output',detail:'The external scope is connected to J7 pin 5 (RC2) and pin 4 (ground).',refs:['J7'],external:'scope'},
 'uart-echo': {title:'Serial echo',detail:'The serial terminal connects through MAX232 at J19. Send text below; SW23 selects RS232 or ESP RX.',refs:['J19','U5','SW23'],external:'serial'},
 'i2c-stepper': {title:'Stepper motor',detail:'The external bipolar motor connects to the four J21 outputs of the onboard L293D driver. J15 is the motor supply input.',refs:['IC1','U3','J21','J15'],external:'motor'},
 'i2c-relays': {title:'Relay outputs',detail:'Relays K1 and K2 follow PCF8574 outputs P0 and P1; their contacts are on terminals J9 and J12.',refs:['IC1','K1','K2','J9','J12']},
};
