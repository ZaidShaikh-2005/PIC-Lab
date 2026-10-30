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
    ; 12  MOVLW 0xff
    DW 0x0eff
    ; 14  MOVWF 0xf93,ACCESS
    DW 0x6e93
    ; 16  MOVLW 0x31
    DW 0x0e31
    ; 18  MOVWF 0xfc8,ACCESS
    DW 0x6ec8
    ; 20  MOVLW 0x28
    DW 0x0e28
    ; 22  MOVWF 0xfc6,ACCESS
    DW 0x6ec6
    ; 24  MOVLW 0x88
    DW 0x0e88
    ; 26  MOVWF 0xfd5,ACCESS
    DW 0x6ed5

motor:
    ; 28  MOVLW 0x4
    DW 0x0e04
    ; 30  MOVWF 0x21,ACCESS
    DW 0x6e21
    ; 32  CALL writePCF
    DW 0xec37
    ; 34  
    DW 0xf000
    ; 36  MOVLW 0x3
    DW 0x0e03
    ; 38  MOVWF 0x20,ACCESS
    DW 0x6e20

delay4:
    ; 40  CALL delay
    DW 0xec4a
    ; 42  
    DW 0xf000
    ; 44  
    DW 0x2e20
    ; 46  BRA delay4
    DW 0xd7fc
    ; 48  MOVLW 0x8
    DW 0x0e08
    ; 50  MOVWF 0x21,ACCESS
    DW 0x6e21
    ; 52  CALL writePCF
    DW 0xec37
    ; 54  
    DW 0xf000
    ; 56  MOVLW 0x3
    DW 0x0e03
    ; 58  MOVWF 0x20,ACCESS
    DW 0x6e20

delay8:
    ; 60  CALL delay
    DW 0xec4a
    ; 62  
    DW 0xf000
    ; 64  
    DW 0x2e20
    ; 66  BRA delay8
    DW 0xd7fc
    ; 68  MOVLW 0x10
    DW 0x0e10
    ; 70  MOVWF 0x21,ACCESS
    DW 0x6e21
    ; 72  CALL writePCF
    DW 0xec37
    ; 74  
    DW 0xf000
    ; 76  MOVLW 0x3
    DW 0x0e03
    ; 78  MOVWF 0x20,ACCESS
    DW 0x6e20

delay16:
    ; 80  CALL delay
    DW 0xec4a
    ; 82  
    DW 0xf000
    ; 84  
    DW 0x2e20
    ; 86  BRA delay16
    DW 0xd7fc
    ; 88  MOVLW 0x20
    DW 0x0e20
    ; 90  MOVWF 0x21,ACCESS
    DW 0x6e21
    ; 92  CALL writePCF
    DW 0xec37
    ; 94  
    DW 0xf000
    ; 96  MOVLW 0x3
    DW 0x0e03
    ; 98  MOVWF 0x20,ACCESS
    DW 0x6e20

delay32:
    ; 100  CALL delay
    DW 0xec4a
    ; 102  
    DW 0xf000
    ; 104  
    DW 0x2e20
    ; 106  BRA delay32
    DW 0xd7fc
    ; 108  BRA motor
    DW 0xd7d7

writePCF:
    ; 110  BSF 0xfc5,0
    DW 0x80c5
    ; 112  CALL waitSSP
    DW 0xec46
    ; 114  
    DW 0xf000
    ; 116  
    DW 0x0e70
    ; 118  
    DW 0x6ec9
    ; 120  CALL waitSSP
    DW 0xec46
    ; 122  
    DW 0xf000
    ; 124  
    DW 0x5021
    ; 126  
    DW 0x6ec9
    ; 128  CALL waitSSP
    DW 0xec46
    ; 130  
    DW 0xf000
    ; 132  BSF 0xfc5,2
    DW 0x84c5
    ; 134  CALL waitSSP
    DW 0xec46
    ; 136  
    DW 0xf000
    ; 138  
    DW 0x0012

waitSSP:
    ; 140  BTFSS 0xf9e,3
    DW 0xa69e
    ; 142  BRA waitSSP
    DW 0xd7fe
    ; 144  BCF 0xf9e,3
    DW 0x969e
    ; 146  
    DW 0x0012

delay:
    ; 148  MOVLW 0x0
    DW 0x0e00
    ; 150  MOVWF 0xfd6,ACCESS
    DW 0x6ed6
    ; 152  BCF 0xff2,2
    DW 0x94f2

delayWait:
    ; 154  BTFSS 0xff2,2
    DW 0xa4f2
    ; 156  BRA delayWait
    DW 0xd7fe
    ; 158  RETURN
    DW 0x0012
END
