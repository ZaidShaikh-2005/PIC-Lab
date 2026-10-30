# PIC18 Board Lab · Simulation edition

Prem Yadav's PIC18F4550 development-board website now includes a 2D firmware
simulation window alongside the original Three.js board explorer.

The simulator loads Intel HEX machine code, executes PIC18 instructions in a
worker, and connects supported peripherals to the wiring recovered from your
DEVBOARD Proteus project. The Proteus layout view reconstructs the original
component positions and wire paths. Pushbuttons, keypad keys, DIP switches,
jumpers, the serial selector, and analog inputs can be operated directly on
the modeled board. The board bench provides instruments and alternate input
controls for focused experiments.

The board explorer and simulator share the same lit dark-green PCB soldermask,
laminate-edge finish, original silkscreen and metal details. The three DIP banks
(SW14, SW20 and SW24) use detailed red rocker-switch models in both views; the simulator rockers
follow its active switch settings. The separate explorer is a static board view.

## Start the website

1. Extract the entire ZIP.
2. Install Python 3 if it is not already available.
3. On Windows, double-click **START-SIMULATION.bat** to open the simulation,
   or **START-WEBSITE.bat** to open the original board explorer.
4. Alternatively, open a terminal in this folder and run:

   ```sh
   python start_server.py --simulation
   ```

   If Windows uses the Python launcher, use `py -3 start_server.py --simulation`.

The launcher serves `dist` on your own computer, opens the page in your default
browser, and prints its address. Leave the terminal open while using the website.
Press Ctrl+C to stop. Use Chrome, Edge, or Firefox with ES modules, Web Workers,
and Canvas support. The original 3D view also needs WebGL and DecompressionStream.

No npm installation is required to use the included website. Opening HTML with
`file://` prevents the worker and assets from loading.

For an existing web host, upload **all the contents of `dist`**, preserving the
`simulator` folder and subfolders. Serve JavaScript modules with a JavaScript
MIME type. HEX files are read locally in the browser; the simulator does not
send your firmware to a remote server.

## Run your firmware

1. Open **Simulator** from the top bar.
2. Upload a complete Intel HEX compiled for **PIC18F4550**, including its reset
   vector and any required configuration records.
3. Set **Fosc** to the effective oscillator frequency used by the firmware
   (20 MHz is the saved Proteus project setting).
4. Match the DIP switches and jumpers to your experiment. Uploading your own HEX
   preserves those settings. A connection preset can help set them.
5. Run, hold the pushbuttons or keypad keys, adjust the ADC inputs, and inspect
   the LCD, LEDs, seven-segment displays, motor, relays, and serial output.

Use Pause, Step, Reset, register inspection, and hexadecimal byte-address
breakpoints to inspect execution. Proteus layout offers pan, zoom, component
pin inspection, and interactive switches.

Start with one of the nine included example HEX files. They use the same loader
and MCU engine as uploaded firmware and set their connection switches automatically.
Read [dist/SIMULATION.md](dist/SIMULATION.md) for the exact pin map and limitations.

## What appears automatically

The board view adds devices as your firmware uses them: the stepper motor when
the coils are driven, an oscilloscope when CCP1 PWM runs, and an RS232 terminal
when the UART transmits. Buzzer sound follows RE0 (steady = the buzzer's ~2.4 kHz
tone; toggling faster than ~60 Hz = that pitch); use the **Sound** switch in the
toolbar. A browser needs one click on the page before it will play audio.

The **Instruments** tab has an **IR remote** (NEC frames on RB0/INT0) and shows the
virtual ESP8266's replies under the serial terminal. When a program sends an
`AT...` line, the RX selector moves to the ESP source automatically.

## Compatibility and verification

This is a new browser emulator with ideal digital peripheral models. It does
not embed Proteus VSM and cannot guarantee identical results for every HEX.
USB, SPI, comparator/capture modes, CCP2, self-programming Flash, and full
analog SPICE behavior are outside this version. The ESP-01 on UART is a virtual
AT-command responder (it joins any Wi-Fi name and reports a fake IP; there is no
real networking), and the IR remote injects NEC frames on RB0/INT0. Recognized unsupported enabled modes stop execution with a message.
Other unmodeled register behavior may differ from hardware.

The bundled "Your Miniproject" example is the real `MINIPROJECT.X.production.hex`
(password lock). In the engine, `123456#` shows CORRECT CODE and runs the
stepper; a wrong code shows INCORRECT CODE and the motor stays still. Thirty-six
automated checks and both browser builds pass. See [VERIFICATION.md](VERIFICATION.md)
for exact observations (2026-10-30 update) and untested areas.

The default PCF8574 I2C address is **0x20** (the physical board's chip). The
bundled `i2c-*` examples switch to 0x38 themselves; change it in Instruments.
Proteus VSM, Proteus IC libraries, and full analog/electrical simulation are
not bundled. No Proteus or physical-board comparison is claimed.

## Edit and rebuild

The CPU, worker, peripheral, and UI modules in `dist/simulator/` are served
directly. The simulator's Three.js board renderer is bundled from
`topboard-source.js`; the explorer is bundled from `app-source.js`.

Install Node.js, then run:

```sh
npm ci
npm run build
npm test
```

Edit `topboard-source.js` for the interactive top view, `app-source.js` and
`view-fit.js` for the explorer, and the HTML/CSS/modules under `dist` for the
pages and emulator. `npm run build` rebuilds **both** `dist/app.js` and
`dist/simulator/topboard.js`. Rebuild after editing either source or a shared
module imported by it, then reload the browser. Direct engine/UI module edits
also require a browser reload.

Tests use Node's built-in test runner; board-view tests also require the
declared `three` dependency installed by `npm ci`.

Regenerate the nine demonstration HEX files and machine-word assembly listings
with `npm run examples`. The generator is `scripts/build-demo-firmware.mjs`;
it does not compile C source. Use your existing MPLAB/compiler workflow for your
own PIC18F4550 HEX.

## Included files

- `dist/`: complete runnable website, original 3D assets, and new simulation.
- `dist/simulator/`: HEX parser, MCU engine, peripherals, circuit model, worker,
  schematic renderer, UI, and demonstration firmware.
- `tests/`: automated engine and worker integration checks.
- `start_server.py` and Windows launchers: local HTTP startup.
- `reference/DEVBOARD.pdsprj`: unchanged supplied Proteus project.
- `app-source.js`, `view-fit.js`, `topboard-source.js`: editable browser-view sources.
- `model-sources/`, `model-baselines/`, and model-building scripts: preserved
  source geometry and rebuild inputs.
- Existing model and Three.js license notices are preserved.

## Original model scope

The original 3D explorer contains all 179 PCB component references: 137 original
models, 36 sourced/adapted substitutes, and 6 footprint-based approximations.
Approximate geometry is not manufacturer-certified mechanical CAD. The separate
Proteus schematic has 164 components and 615 wire paths; PCB and schematic
component counts are different.

Optional model rebuilding, after `npm install`:

```sh
npm run models:initial
npm run models:complete
```

These commands overwrite the 3D model assets using included baseline inputs.
Fonts may load from Google Fonts with system-font fallbacks. Simulation code,
examples, circuit data, and 3D assets are included locally.

## Package a verified distribution

```sh
python scripts/package-project.py --output PIC18-Board-Lab-Simulation-Realistic.zip
```

The archive includes runnable bundles and all project sources/assets. It omits
`node_modules`, logs, and caches. The script checks entry CRCs and compares each
archived file's SHA-256 with its source before reporting success.
