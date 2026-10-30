// Virtual ESP-01 (ESP8266) AT-command responder on the board's UART (PIC TX = RC6, PIC RX = RC7).
// It is a protocol model only: it answers the common AT commands the way stock AT firmware does and
// pretends to join any Wi-Fi network. No real networking happens.
export class Esp8266 {
  constructor(board) { this.board = board; this.reset(); }
  reset() {
    this.line = ''; this.echo = true; this.mode = 1; this.connected = false; this.ssid = '';
    this.ip = '0.0.0.0'; this.mux = 0; this.link = false; this.sendLeft = 0; this.sendTotal = 0; this.log = '';
  }
  say(text, delay = 0.004) {
    this.board.schedule(delay, () => {
      this.log = (this.log + text.replace(/\r/g, '')).slice(-1500);
      this.board.cpu?.peripherals.receive(text);
    });
  }
  feed(byte) {
    if (this.sendLeft > 0) {                       // payload after AT+CIPSEND: not parsed as commands
      this.sendLeft--;
      if (this.sendLeft === 0) this.say(`\r\nRecv ${this.sendTotal} bytes\r\n\r\nSEND OK\r\n`);
      return;
    }
    const ch = String.fromCharCode(byte);
    if (ch === '\n') { const cmd = this.line.trim(); this.line = ''; if (cmd) this.command(cmd); return; }
    if (ch !== '\r') this.line += ch;
    if (this.line.length > 200) this.line = '';
  }
  command(cmd) {
    const up = cmd.toUpperCase();
    if (!up.startsWith('AT')) return;               // ordinary serial text: not for the ESP
    const board = this.board;
    if (board.inputs.mux !== 'esp') { board.inputs.mux = 'esp'; board.invalidate(); } // route ESP TX to the PIC RX
    const echo = this.echo ? cmd + '\r\r\n' : '';
    const OK = '\r\nOK\r\n', ERR = '\r\nERROR\r\n';
    const arg = cmd.includes('=') ? cmd.slice(cmd.indexOf('=') + 1) : '';
    const base = up.split('=')[0].replace(/_(CUR|DEF)$/, '').replace('?', '');
    const query = up.endsWith('?');
    const reply = (text, delay) => this.say(echo + text, delay);
    switch (base) {
      case 'AT': return reply(OK);
      case 'ATE0': this.echo = false; return reply(OK);
      case 'ATE1': this.echo = true; return this.say(cmd + '\r\r\n' + OK);
      case 'AT+RST':
        this.connected = false; this.ip = '0.0.0.0'; this.link = false;
        reply(OK); this.say('\r\nets Jan  8 2013,rst cause:2, boot mode:(3,6)\r\n\r\nready\r\n', 0.35); return;
      case 'AT+GMR':
        return reply('AT version:1.7.4.0(May 11 2020 19:13:04)\r\nSDK version:3.0.4(9532ceb)\r\ncompile time:May 27 2020 10:12:17\r\nBin version(Wroom 02):1.7.4\r\n' + OK);
      case 'AT+CWMODE':
        if (query) return reply(`+CWMODE:${this.mode}\r\n` + OK);
        this.mode = Number(arg) || this.mode; return reply(OK);
      case 'AT+CWJAP': {
        if (query) return reply(this.connected ? `+CWJAP:"${this.ssid}","aa:bb:cc:dd:ee:ff",6,-55\r\n` + OK : 'No AP\r\n' + OK);
        const m = /^"([^"]*)"\s*,\s*"([^"]*)"/.exec(arg);
        if (!m || !m[1]) return reply('+CWJAP:3\r\n\r\nFAIL\r\n', 0.5);
        this.ssid = m[1]; this.connected = true; this.ip = '192.168.1.105';
        return reply('WIFI CONNECTED\r\nWIFI GOT IP\r\n' + OK, 1.2);
      }
      case 'AT+CWQAP': this.connected = false; this.ip = '0.0.0.0'; this.link = false; return reply('WIFI DISCONNECT\r\n' + OK);
      case 'AT+CWLAP': return reply('+CWLAP:(3,"ELECTRONICSTREE",-52,"aa:bb:cc:dd:ee:ff",6)\r\n+CWLAP:(4,"Lab-Network",-67,"11:22:33:44:55:66",1)\r\n' + OK, 0.6);
      case 'AT+CIFSR':
        return reply(`+CIFSR:APIP,"192.168.4.1"\r\n+CIFSR:APMAC,"5e:cf:7f:12:34:56"\r\n+CIFSR:STAIP,"${this.ip}"\r\n+CIFSR:STAMAC,"5c:cf:7f:12:34:56"\r\n` + OK);
      case 'AT+CIPMUX': if (query) return reply(`+CIPMUX:${this.mux}\r\n` + OK); this.mux = Number(arg) || 0; return reply(OK);
      case 'AT+CIPSTART':
        if (!this.connected) return reply('\r\nERROR\r\nCLOSED\r\n');
        this.link = true; return reply((this.mux ? '0,' : '') + 'CONNECT\r\n' + OK, 0.3);
      case 'AT+CIPSEND': {
        const n = Number(arg.split(',').pop());
        if (!this.link) return reply('link is not valid\r\n' + ERR);
        if (n > 0) { this.sendLeft = n; this.sendTotal = n; return reply(OK + '> '); }
        return reply(ERR);
      }
      case 'AT+CIPCLOSE': this.link = false; return reply((this.mux ? '0,' : '') + 'CLOSED\r\n' + OK);
      case 'AT+CIPSTATUS': return reply(`STATUS:${this.link ? 3 : this.connected ? 2 : 5}\r\n` + OK);
      case 'AT+CIPSERVER': case 'AT+CWSAP': case 'AT+CIPMODE': case 'AT+SLEEP': case 'AT+UART': case 'AT+CWDHCP':
      case 'AT+CIPSTA': case 'AT+CIPAP': case 'AT+CWAUTOCONN': case 'AT+CIPSTO': case 'AT+CIPDINFO': case 'AT+CWHOSTNAME':
        return reply(OK);
      default: return reply(ERR);
    }
  }
}
