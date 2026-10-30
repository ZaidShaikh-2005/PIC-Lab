LIST P=18F4550
#include <p18f4550.inc>
ORG 0
    ; 0  MOVLW 0xf
    DW 0x0e0f
    ; 2  MOVWF 0xfc1,ACCESS
    DW 0x6ec1
    ; 4  MOVLW 0x7
    DW 0x0e07
    ; 6  MOVWF 0xfb4,ACCESS
    DW 0x6eb4
    ; 8  MOVLW 0x48
    DW 0x0e48
    ; 10  MOVWF 0xfd5,ACCESS
    DW 0x6ed5
    ; 12  CLRF 0xf93
    DW 0x6a93
    ; 14  MOVLW 0x88
    DW 0x0e88
    ; 16  MOVWF 0xfd5,ACCESS
    DW 0x6ed5

blink:
    ; 18  MOVLW 0xff
    DW 0x0eff
    ; 20  MOVWF 0xf8a,ACCESS
    DW 0x6e8a
    ; 22  MOVLW 0x14
    DW 0x0e14
    ; 24  MOVWF 0x20,ACCESS
    DW 0x6e20

onDelay:
    ; 26  CALL delay
    DW 0xec19
    ; 28  
    DW 0xf000
    ; 30  DECFSZ 0x20,F,ACCESS
    DW 0x2e20
    ; 32  BRA onDelay
    DW 0xd7fc
    ; 34  CLRF 0xf8a
    DW 0x6a8a
    ; 36  MOVLW 0x14
    DW 0x0e14
    ; 38  MOVWF 0x20,ACCESS
    DW 0x6e20

offDelay:
    ; 40  CALL delay
    DW 0xec19
    ; 42  
    DW 0xf000
    ; 44  
    DW 0x2e20
    ; 46  BRA offDelay
    DW 0xd7fc
    ; 48  BRA blink
    DW 0xd7f0

delay:
    ; 50  MOVLW 0x0
    DW 0x0e00
    ; 52  MOVWF 0xfd6,ACCESS
    DW 0x6ed6
    ; 54  BCF 0xff2,2
    DW 0x94f2

delayWait:
    ; 56  BTFSS 0xff2,2
    DW 0xa4f2
    ; 58  BRA delayWait
    DW 0xd7fe
    ; 60  RETURN
    DW 0x0012
END
