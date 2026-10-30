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
    ; 14  MOVLW 0x3f
    DW 0x0e3f
    ; 16  MOVWF 0xf92,ACCESS
    DW 0x6e92
    ; 18  MOVLW 0xa
    DW 0x0e0a
    ; 20  MOVWF 0xfc1,ACCESS
    DW 0x6ec1
    ; 22  MOVLW 0x82
    DW 0x0e82
    ; 24  MOVWF 0xfc0,ACCESS
    DW 0x6ec0
    ; 26  MOVLW 0x11
    DW 0x0e11
    ; 28  MOVWF 0xfc2,ACCESS
    DW 0x6ec2

sample:
    ; 30  BSF 0xfc2,1
    DW 0x82c2

waitADC:
    ; 32  BTFSC 0xfc2,1
    DW 0xb2c2
    ; 34  BRA waitADC
    DW 0xd7fe
    ; 36  MOVF ADRESL,W
    DW 0x50c3
    ; 38  MOVWF LATB
    DW 0x6e8a
    ; 40  BRA sample
    DW 0xd7fa
END
