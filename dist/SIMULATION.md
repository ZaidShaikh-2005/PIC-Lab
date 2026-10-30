# PIC18F4550 simulation guide

## What runs

Upload Intel HEX compiled for PIC18F4550. Machine instructions execute in a
worker and read/write the modeled PIC registers. Supported devices respond to
those register operations and the saved connections. The UI does not replace
HEX with a canned animation or infer a program from its filename. Included
examples use the same execution engine.

Original schematic positions, 615 wire polylines, 164 components, and their
signal connections were recovered from `DEVBOARD.pdsprj`. Web symbols are
reconstructed; this is not a pixel-identical export of the Proteus application.
Proteus layout offers pan, zoom, pin inspection, and interactive switches.
Pushbuttons, keypad keys, DIP switches, jumpers, the serial selector, and analog
inputs can be operated directly on the modeled board. The board bench provides
instruments and alternate input controls for focused experiments.

## Firmware requirements

- Target **PIC18F4550**, with up to 32 KB of program Flash.
- Include complete reset/startup code at `0x0000`. A bootloader fragment or
  application starting above zero needs its corresponding startup code included.
- Set **Fosc** manually to the effective oscillator frequency your firmware
  uses. The saved project specifies 20 MHz. PLL/oscillator configuration is not
  automatically converted into a running clock; `_XTAL_FREQ` alone does not
  set the UI value.
- Intel HEX data, EOF, segment/linear address, and start-address records are
  accepted. Checksums, lengths, conflicting duplicates, memory bounds, EOF,
  and reset-vector bytes are validated. Configuration (`0x300000`), ID
  (`0x200000`), and initial EEPROM (`0xF00000`) data are accepted.
- XINST follows configuration byte `0x300006` when present; otherwise it defaults
  to OFF. Compile consistently. Configuration memory is retained for table reads.
- Configure TRIS, analog/digital selection, peripheral and interrupt enables,
  and connection switches as your real program does. `ADCON1=0x0F` and
  `CMCON=0x07` suit digital experiments. ADC experiments need their selected
  AN channels enabled instead.

Invalid files display a message and leave the previous firmware loaded.
Recognized unsupported modes can halt with a compatibility message. Reset or
load another image to clear a CPU execution error.

## Exact board connections

These connections follow the supplied Proteus circuit, including shared pins.

| Device or control | PIC / expander connection | Required switch or note |
| --- | --- | --- |
| LEDs D5–D12 | RB0–RB7 respectively | DSW1 switches 1–8 connect each LED |
| Pushbuttons | RC0, RC1, RC2, RE2 | Active low with pull-ups; hold to press |
| MCLR button | MCU reset | Held reset suspends worker instruction execution |
| INT0 button | RB0 / INT0 | JP1 connects the active-high button |
| LCD D0–D7 | RD0–RD7 | DSW2 switches 1–8 enable corresponding lines |
| LCD RS | RC1 | DSW3 switch 2 |
| LCD R/W | RC0 | DSW3 switch 3 |
| LCD E | RC2 | DSW3 switch 4 |
| LCD contrast | RV1 | DSW3 switch 1; contrast slider is visual |
| DSW3 switch 5 | No modeled function | Preserved from the saved circuit |
| Seven-segment A, B, C, D, E, F, G | RD1, RD0, RD5, RD6, RD7, RD2, RD3 | Active-high common-cathode model |
| AFF1 / AFF2 enables | RA1 / RA0 | Multiplexing has 40 ms visual persistence |
| Optional bench decimal point | RD4 | Saved Proteus symbol has no connected DP pin |
| Keypad rows | RB5, RB6, RB7 | Three rows, four columns, 12 actual buttons |
| Keypad columns | RB1, RB2, RB3, RB4 | 1 2 3 A / 4 5 6 B / 7 8 9 C |
| Potentiometer R6 | RA5 / AN4 | JP2; slider spans 0–5 V |
| LM35 U4 | RE1 / AN6 | JP3; ideal 10 mV/°C output |
| Buzzer BUZ2 | RE0 through Q2 | Active buzzer: steady high = ~2.4 kHz tone; RE0 toggled above ~60 Hz = that pitch. Toolbar **Sound** switch (on by default; a click on the page is needed first) |
| D4 / CCP1 output | RC2 | Shares the LCD E line |
| I²C SDA / SCL | RB0 / RB1 | MSSP master or software I²C |
| Relays RL1 / RL3 | PCF P0 / P1 | Logic high energizes each ideal relay |
| Stepper ST1–ST4 | PCF P2–P5 → L293D | Coil phase controls an ideal rotor |
| DS1307 U7 | I²C address 0x68 | Clock follows simulated time |
| 24LC32A U6 | I²C address 0x50 | 4096 bytes; two-byte address; 32-byte page wrap |
| UART TX / RX | RC6 / RC7 | Asynchronous EUSART through selected RX source |
| RX selector SW23 | RS232 / ESP serial source | Chooses the terminal input source |
| JP4 | ESP GPIO0 to GND | Jumper visible; boot-mode effect unmodeled |
| ESP-01 (U7) | UART RC6 / RC7 | Virtual AT responder: AT, ATE0/1, RST, GMR, CWMODE, CWJAP, CWQAP, CWLAP, CIFSR, CIPMUX, CIPSTART, CIPSEND, CIPCLOSE, CIPSTATUS; joins any network and reports 192.168.1.105. RX selector moves to ESP automatically on an `AT` line |
| IR receiver (I1) | RB0 / INT0 | Instruments tab remote sends NEC frames (address 0x00, 21 mini-remote keys); idle high, active-low pulses |
| JP5 | I²C extension header | No external device attached |
| JP6 / power selector | Ideal board supply | Use Board power; regulators are idealized |

U2's value says PCF8574, but its project model is PCF8574A. The default 7-bit
address is **0x20** (PCF8574, write byte **0x40**), matching the physical board and
the MINIPROJECT firmware. The selector also offers PCF8574A at **0x38** (write byte
**0x70**); the bundled `i2c-*` examples select it automatically. Match your code;
addresses are not rewritten.

RC0–RC2 serve pushbuttons and the LCD. PORTD serves LCD and seven-segment output.
RB0/RB1 serve LEDs and I²C. Match switches and TRIS to the experiment. Direct
opposing GPIO drives on connected nets generate a warning, which does not prove
physical electrical safety or the absence of every conflict.

The saved preset restores DSW1 OFF, DSW2 ON, DSW3 ON, and JP1–JP5 open. Other
presets change connections, not firmware. Uploaded HEX keeps current settings.

## Demonstration HEX files

| Example | Behavior at 20 MHz | How to interact |
| --- | --- | --- |
| buttons-leds | Reads RC0, RC1, RC2, RE2 and writes RB0–RB3 | Hold a pushbutton; its LED lights |
| led-blink | Timer0 polls an LED-bank delay | Enabled PORTB LEDs alternate |
| lcd-hello | Writes both LCD rows over eight-bit data bus | “PIC18 BOARD LAB” / “HEX IS RUNNING!” |
| adc-pot | Samples AN4 and writes ADRESL to PORTB | Move pot; watch 10-bit ADC result |
| pwm-10khz | Timer2/CCP1, 10 kHz, 49.6% PWM | Inspect calculated trace and registers |
| uart-echo | Prints startup line, then echoes bytes | Send terminal text; baud approximately 9615 |
| i2c-stepper | Sends phases to PCF8574A at 0x38 | Watch coils, angle, and I²C ACKs |
| i2c-relays | Sends 1, 2, 3, 0 to expander | Watch relay contact indication |
| keypad-row-scan | Scans the first physical row only | Keys 1, 2, 3, A change digit segments |

All 12 matrix switches are connected. The small keypad example scans only the
first row; a full keypad program must drive/read all three rows itself.

Examples include `.hex` and `.asm` files in `simulator/examples`. Listings show
machine words, labels, and comments. Regenerate HEX and configuration records
using `scripts/build-demo-firmware.mjs` in the project source. These are not an
MPLAB/XC8 compiler project. LCD busy-flag timing is exposed but fast writes are
accepted; the LCD example is an emulator check, not hardware timing proof.

## Controls and instruments

- **On-board controls:** press and hold the 3D pushbuttons and keypad keys; click individual DIP rockers, jumpers, and SW23; drag across R6 or J8 to adjust analog inputs. These controls update the simulation directly without a separate control panel. Use arrow keys when an analog control has keyboard focus.
- **SW19 note:** the exported PCB routes SW19 through RC3, which is not present on the PIC18F4550 model. The board reports this wiring mismatch inline; the schematic-only RE2 input is available in Instruments.

- **Run / Pause / Reset / Step** execute, stop, return to reset vector, or execute
  one instruction. Modeled reset also clears visible LCD/output state for a
  repeatable experiment; this is broader than physical MCU-only MCLR reset.
- **Hold to press** uses pointer/keyboard release. **Latch buttons on click**
  provides persistent presses for inspection.
- **Breakpoint** takes an even hexadecimal **byte address**, e.g. `0040`.
  Continue executes that instruction once before checking the breakpoint again.
- **Fosc** changes reset the MCU. **Speed** scales requested simulated progress.
  Achieved speed is displayed; frequent GPIO changes may slow execution.
- **Board power** stops execution and gates modeled outputs. It is not a full
  power-on, brownout, regulator, or battery timing model.
- **Serial terminal** sends UTF-8 bytes with optional CR+LF. Selected RX source
  must match. It models bytes, not RS232 voltages or an external ESP program.
- **Logic trace** records instruction-timed RC2 changes for the last 100 ms,
  capped at 400 edges. With CCP1 PWM enabled, it instead displays an analytic
  waveform from Timer2/CCP1 configuration. It is not an analog measurement.
- **Download memory** exports internal EEPROM, external EEPROM, and RTC RAM to
  JSON. There is no import or persistent browser storage. Refresh creates a
  new board session.

## Modeled behavior and limits

| Area | Implemented | Limits |
| --- | --- | --- |
| MCU | Standard PIC18 arithmetic, logic, moves, branches, calls, stack, table reads, indirect and extended modes | New implementation; no independent compiler/Proteus conformance certification |
| GPIO / interrupts | PORT/LAT/TRIS, PORTB pull-ups, INT0–2, RB change, high/low vectors, FAST context | Ideal thresholds; unmodeled SFR details can differ |
| Timers | Timer0/1/2/3 internal clock, prescale, postscale, flags; selected external edges | No Timer1 crystal or complete asynchronous/sleep timing |
| PWM | Timer2/CCP1 single output on RC2 | Enhanced bridge/dead-band and CCP2 unmodeled |
| ADC | Ten-bit AN4 pot and AN6 LM35, channel selection, formatting, conversion flag | Ideal samples; no settling, leakage, noise, or general SPICE solver |
| LCD | HD44780 16×2, 4/8-bit data, DDRAM/CGRAM, cursor, shifts, reads, busy flag | Permissive busy writes; character ROM and blink cadence approximated |
| UART | Async baud timing, TX stages, RX FIFO/overrun, flags | No synchronous, nine-bit, autobaud, break/framing model |
| I²C | MSSP master SSPM=8, start/restart/stop, ACKs, reads, software GPIO I²C | No SPI/slave, clock stretching, arbitration, or waveform-level MSSP trace |
| PCF8574/A | Addressed eight-bit port and actuator mapping | External inputs and source current simplified |
| DS1307 | BCD time/date, halt, 12/24-hour mode, pointer and registers | Seeded from host local time; square-wave output absent |
| 24LC32A | 4096 bytes, random/sequential reads, page wrap, ideal 5 ms write busy/NACK | No endurance/corruption model; persistence simplified |
| Internal EEPROM | Initial HEX bytes, read/write/unlock, completion flag | Ideal write time; Flash/config programming rejected |
| Watchdog / sleep | Nominal WDT period, prescale, clear/reset, basic sleep/wake | No RC drift or comprehensive power-management model |
| Actuators | Relays, buzzer/sound, coil phase and ideal stepper | No torque/load, inertia, inductance, or contact bounce |
| Wiring | Recovered connections, DIP/jumpers, resistor network, ideal switches | DC digital approximation, not general transistor/amplifier/regulator models |

USB, Streaming Parallel Port, SPI, I²C slave, capture/compare, CCP2, analog
comparators and Flash programming are outside this release. ESP/Wi-Fi is a
protocol-level AT responder only (no real network), and the IR remote is a
fixed NEC key set. Recognized unsupported enabled modes stop with a
message. Not every use of unmodeled behavior is detectable, and acceptance of
a HEX does not guarantee correct hardware behavior.

The unchanged Proteus project is supplied in `reference/` for experiments
requiring its VSM/SPICE models. Validate final programs and electrical/timing
behavior in Proteus and on the real board.

## Verification status

Thirty-six automated checks and both browser builds pass on Windows. Engine and
worker coverage includes HEX validation, wiring, LCD, buttons/LEDs, ADC,
timers, PWM, UART, I2C, keypad, interrupts, EEPROM, load/run/pause/reset,
MCLR, invalid uploads, and breakpoints. Board tests cover wiring, DIP models,
hit areas, shared finish, and camera framing.

The built website was opened locally in Brave/Chromium. All nine examples
were exercised, the full board fit its viewport, and the explorer, Instruments,
and reconstructed schematic rendered. All DIP rockers and direct jumpers were
toggled; pushbuttons, all keypad keys, SW23, R6 and J8 were exercised. No console
warnings/errors were reported in the checked sessions. J8 input synchronization
was checked, but firmware-driven AN6 temperature conversion was not; none of
the included examples samples it. The keypad example scans only the first row.
Audible buzzer output, touch devices, and other browser engines were not checked.

The bundled `miniproject` example is the real `MINIPROJECT.X.production.hex`; its
password and stepper flow was verified headless (see `VERIFICATION.md`, 2026-10-30
update, which also records two engine fixes). No Proteus or hardware comparison
was performed. Proteus
VSM, Proteus IC libraries, and a general analog/SPICE solver are not included.
See the project-root `VERIFICATION.md` for the detailed evidence and limits.

Instruction encodings/register addresses follow Microchip's
[PIC18F2455/2550/4455/4550 data sheet, DS39632E](https://ww1.microchip.com/downloads/en/DeviceDoc/39632E.pdf).
The engine was written for this website. It is not a Microchip or Labcenter
product or a replacement for their complete simulation tools.
