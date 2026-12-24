<p align="center">
  <a href="https://pic-lab-zaid.vercel.app/"><img src="./reference/pic-lab-cover.webp" width="100%" alt="PIC LAB — PIC18F4550 development board and simulator"></a>
</p>

<h1 align="center">PIC-Lab · PIC18F4550 Development Board</h1>

<p align="center">
  <strong>Joint 1st place · SPIT Semester V Mini Project Exhibition · Round 2</strong><br>
  Team G15 · Zaid Shaikh, Prem Yadav and Anjali Yadav
</p>

<p align="center">
  <a href="https://pic-lab-zaid.vercel.app/simulation"><strong>Open simulator</strong></a> ·
  <a href="https://pic-lab-zaid.vercel.app/"><strong>Explore in 3D</strong></a> ·
  <a href="https://github.com/ZaidShaikh-2005/PIC-Lab/raw/refs/heads/main/reference/PIC-Lab-Demo.mp4"><strong>Demo video ↓</strong></a> ·
  <a href="https://github.com/ZaidShaikh-2005/PIC-Lab/archive/refs/heads/main.zip"><strong>Download project ZIP</strong></a> ·
  <a href="#project-resources"><strong>Resources</strong></a>
</p>

We built **PIC-Lab** to switch between experiments on a single development board. An LED bank, LCD, keypad, analog inputs and motor driver share the pins of a 40-pin PIC18F4550. DIP switches and jumpers let us change the circuit without rewiring the board.

You can run the firmware in a browser, trace a signal through the schematic and find the same component on the physical board. Start with the LCD, [choose one of ten experiments](#firmware-experiments) or [run your own HEX file](#run-your-own-firmware).

## Try the LCD in one click

**[Run the LCD example →](https://pic-lab-zaid.vercel.app/simulation?experiment=lcd-hello)**

Open **Instruments** and look at the two display rows. The first reads `PIC18 BOARD LAB` and the second reads `HEX IS RUNNING!`. Open **Schematic** to follow the eight data lines from PORTD to the LCD. The enable signal comes from RC2, which the PWM experiment also uses.

> If the 3D view cannot start, use **Instruments** for the controls and readouts. The 3D views require WebGL and browser support for `DecompressionStream`. The firmware runs in a browser worker.

## The physical board

<p align="center">
  <a href="./reference/PIC-Lab-Board.webp"><img src="./reference/PIC-Lab-Board.webp" width="32%" alt="Assembled PIC18F4550 board from above"></a>
  <a href="./reference/PIC-Lab-Angled-View.webp"><img src="./reference/PIC-Lab-Angled-View.webp" width="32%" alt="Board components and connectors at an angle"></a>
  <a href="./reference/PIC-Lab-Exhibition.webp"><img src="./reference/PIC-Lab-Exhibition.webp" width="32%" alt="Project display at the exhibition"></a>
</p>

<p align="center">
  <a href="./reference/PIC-Lab-Board.webp">Top view</a> ·
  <a href="./reference/PIC-Lab-Angled-View.webp">Angled view</a> ·
  <a href="./reference/PIC-Lab-Exhibition.webp">Exhibition setup</a>
</p>

[Download the 22-second demo (MP4)](https://github.com/ZaidShaikh-2005/PIC-Lab/raw/refs/heads/main/reference/PIC-Lab-Demo.mp4) · [Download the Proteus project](https://github.com/ZaidShaikh-2005/PIC-Lab/raw/refs/heads/main/reference/DEVBOARD.pdsprj) · [Browse the original files](./reference/) · [Portfolio](https://zaidshaikh-2005.github.io/Portfolio/projects.html#pic-lab)

## Firmware experiments

Select an experiment below to load the program and its switch settings. You can also choose it under **Example firmware** and click **Load example**. The expected results assume **20 MHz**.

| Run in browser | What to try | Files |
| --- | --- | --- |
| [LCD message](https://pic-lab-zaid.vercel.app/simulation?experiment=lcd-hello) | Read both rows of the 16×2 LCD. | [HEX](./dist/simulator/examples/lcd-hello.hex) · [ASM](./dist/simulator/examples/lcd-hello.asm) |
| [LED bank](https://pic-lab-zaid.vercel.app/simulation?experiment=led-blink) | Watch D5–D12 switch on and off together. | [HEX](./dist/simulator/examples/led-blink.hex) · [ASM](./dist/simulator/examples/led-blink.asm) |
| [Buttons to LEDs](https://pic-lab-zaid.vercel.app/simulation?experiment=buttons-leds) | Hold RC0 in Instruments to light D5. | [HEX](./dist/simulator/examples/buttons-leds.hex) · [ASM](./dist/simulator/examples/buttons-leds.asm) |
| [Potentiometer](https://pic-lab-zaid.vercel.app/simulation?experiment=adc-pot) | Move R6 and watch the 10-bit ADC value change from 0 to 1023. | [HEX](./dist/simulator/examples/adc-pot.hex) · [ASM](./dist/simulator/examples/adc-pot.asm) |
| [PWM output](https://pic-lab-zaid.vercel.app/simulation?experiment=pwm-10khz) | Check the RC2 trace for 10 kHz at 49.6% duty. | [HEX](./dist/simulator/examples/pwm-10khz.hex) · [ASM](./dist/simulator/examples/pwm-10khz.asm) |
| [UART echo](https://pic-lab-zaid.vercel.app/simulation?experiment=uart-echo) | Send text through the RS232 terminal and read the reply. | [HEX](./dist/simulator/examples/uart-echo.hex) · [ASM](./dist/simulator/examples/uart-echo.asm) |
| [Keypad scan](https://pic-lab-zaid.vercel.app/simulation?experiment=keypad-row-scan) | Press 1, 2, 3 or A to change the seven-segment display. | [HEX](./dist/simulator/examples/keypad-row-scan.hex) · [ASM](./dist/simulator/examples/keypad-row-scan.asm) |
| [I²C stepper](https://pic-lab-zaid.vercel.app/simulation?experiment=i2c-stepper) | Follow the coil sequence and the motor angle. | [HEX](./dist/simulator/examples/i2c-stepper.hex) · [ASM](./dist/simulator/examples/i2c-stepper.asm) |
| [I²C relays](https://pic-lab-zaid.vercel.app/simulation?experiment=i2c-relays) | Watch the two relays cycle through four states. | [HEX](./dist/simulator/examples/i2c-relays.hex) · [ASM](./dist/simulator/examples/i2c-relays.asm) |
| [Keypad lock](https://pic-lab-zaid.vercel.app/simulation?experiment=miniproject) | Follow the LCD prompt and observe the stepper response. | [HEX](./dist/simulator/examples/miniproject.hex) |

The [firmware folder](./dist/simulator/examples/) contains the ten programs above and an additional [ESP-01 AT test](./dist/simulator/examples/miniproject-esp-at-test.hex). The nine short examples include assembly listings. Both mini-project files are supplied as compiled HEX.

<details>
<summary><strong>Keypad lock and I²C settings</strong></summary>

The **Your Miniproject** example uses a PCF8574 at `0x20`. The [recorded firmware checks](./VERIFICATION.md) show that the demo sequence `123456#` produces `CORRECT CODE` and starts the motor. A wrong sequence leaves the motor still. The two dedicated I²C examples select `0x38` for the PCF8574A automatically. Check this setting in **Instruments** if your own program receives a NACK.

</details>

## Run your own firmware

1. Compile a complete **PIC18F4550 Intel HEX** file with startup code at `0x0000` and any required configuration records.
2. Open the [simulator](https://pic-lab-zaid.vercel.app/simulation), set **Fosc** to your firmware clock and choose the appropriate connection preset. The saved Proteus project uses 20 MHz.
3. Select **Upload .hex** or drop the file onto the upload area. The browser reads the file locally and keeps your current switches and jumpers.
4. Click **Run** if the program is paused. Use **Pause** and **Step** to inspect registers, or set a breakpoint at an even hexadecimal byte address such as `0040`.

**An LED stays dark?** RB0 drives D5 through DSW1 switch 1. Check the switch before changing the program. RB0 and RB1 also carry I²C signals. See the [pin map and switch settings](./dist/SIMULATION.md#exact-board-connections) for the other shared pins.

<details>
<summary><strong>Instruments, controls and shared pins</strong></summary>

- **Board** lets you hold pushbuttons and keypad keys, toggle DIP switches, move jumpers and adjust analog inputs. The explorer is a separate 3D view for inspecting parts.
- **Instruments** exposes the LCD, ADC readings, PWM trace and serial terminal. The stepper, oscilloscope and terminal also appear on the board when the firmware drives their peripherals.
- **UART and IR** share the lab with a virtual ESP-01. SW23 selects the UART receive source. An AT command selects the ESP responder automatically. The virtual remote sends NEC frames to RB0/INT0.
- **Schematic** lets you zoom in, inspect pins and operate supported switches. The PCB routes SW19 to RC3, which is absent on the modeled PIC. For that input, use the RE2 control in Instruments.

</details>

## Project resources

| Resource | What you will find |
| --- | --- |
| [Simulator guide](./dist/SIMULATION.md) · [Verification notes](./VERIFICATION.md) | Supported instructions, wiring, test results and known differences from hardware. |
| [Proteus design](./reference/DEVBOARD.pdsprj) · [Recovered netlist](./dist/simulator/assets/proteus-netlist.json) · [Schematic renderer](./dist/simulator/schematic.js) | The original design and the data used to reconstruct 164 components and 615 wire paths. |
| [3D model](./dist/assets/board.glb.gz) · [Component data](./dist/assets/board.json) · [Model sources](./model-sources/) | Geometry and metadata for 179 PCB references. The explorer lets you search parts and inspect connections. |
| [HEX loader](./dist/simulator/hex.js) · [PIC18 engine](./dist/simulator/pic18.js) · [Worker](./dist/simulator/worker.js) | How the browser loads a program and executes instructions. |
| [Board wiring](./dist/simulator/board.js) · [Peripherals](./dist/simulator/peripherals.js) · [Devices](./dist/simulator/devices.js) | How register writes and switch positions affect the virtual hardware. |
| [Explorer](./app-source.js) · [Interactive board](./topboard-source.js) · [Simulator interface](./dist/simulator/app.js) | Editable sources for the Three.js views and the instrument panel. |
| [Tests](./tests/) · [Build scripts](./scripts/) · [Runnable site](./dist/) | Automated checks, firmware generation, packaging and the prebuilt website. |

## Run locally

Download and extract the [complete ZIP](https://github.com/ZaidShaikh-2005/PIC-Lab/archive/refs/heads/main.zip). Install Python 3. On Windows, double-click [START-SIMULATION.bat](./START-SIMULATION.bat) for the simulator or [START-WEBSITE.bat](./START-WEBSITE.bat) for the explorer.

To start from a terminal, use Git and Python 3.

```sh
git clone https://github.com/ZaidShaikh-2005/PIC-Lab.git
cd PIC-Lab
python start_server.py --simulation
```

The [launcher](./start_server.py) opens the browser and prints the local URL. Keep the terminal open and use **Ctrl+C** to stop. You can use `py -3` on Windows or `python3` on macOS and Linux. Omit `--simulation` to open the explorer. Loading the HTML directly with `file://` prevents the worker and assets from loading.

<details>
<summary><strong>Rebuild, test or package the project</strong></summary>

The prebuilt website runs without npm. Install Node.js and npm to update the browser bundles or run the tests.

```sh
npm ci
npm run build
npm test
```

- The [build commands](./package.json) regenerate `dist/app.js` and `dist/simulator/topboard.js`. The remaining simulator modules are served directly.
- Run `npm run examples` to regenerate the nine example HEX files and listings with the [firmware generator](./scripts/build-demo-firmware.mjs). Use your PIC compiler for C projects.
- To rebuild the 3D assets from the [model baselines](./model-baselines/), run `npm run models:initial` followed by `npm run models:complete`. These commands overwrite the generated assets.
- Run `python scripts/package-project.py --output PIC-Lab.zip` to build and verify a distribution archive. To host the website, publish the complete `dist/` folder with its subdirectories intact.

</details>

## Simulation limits

The emulator models digital logic and selected analog inputs. USB, SPI, self-programming Flash, full analog simulation and Proteus VSM are outside its scope. The ESP-01 responds to AT commands locally without connecting to Wi-Fi. Motor movement and relay states are visual models. Check timing and electrical behavior on the physical board.

## Team and credits

**Team G15** · [Zaid Shaikh](https://github.com/ZaidShaikh-2005), [Prem Yadav](https://github.com/Prem7105) and Anjali Yadav  
**Mentors** · Prof. G. Haldankar and Prof. Priya Deshpande  
**Sardar Patel Institute of Technology, Mumbai** · Semester V Mini Project Exhibition

This repository is Zaid Shaikh’s fork of [Prem Yadav’s original PIC-Lab website](https://github.com/Prem7105/PIC-Lab). The 3D board uses 137 original models, 36 sourced or adapted substitutes and 6 footprint approximations. See the [Three.js license](./dist/THREE-LICENSE.txt) and [KiCad model notices](./dist/KICAD-MODELS-LICENSE.txt).
