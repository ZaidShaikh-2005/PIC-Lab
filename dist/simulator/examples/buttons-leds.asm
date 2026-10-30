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
    ; 14  MOVLW 0x7
    DW 0x0e07
    ; 16  MOVWF 0xf94,ACCESS
    DW 0x6e94
    ; 18  MOVLW 0x7
    DW 0x0e07
    ; 20  MOVWF 0xf96,ACCESS
    DW 0x6e96

loop:
    ; 22  CLRF 0x20
    DW 0x6a20
    ; 24  BTFSS 0xf82,0
    DW 0xa082
    ; 26  BRA pressed0
    DW 0xd001
    ; 28  BRA next0
    DW 0xd001

pressed0:
    ; 30  BSF 0x20,0
    DW 0x8020

next0:
    ; 32  BTFSS 0xf82,1
    DW 0xa282
    ; 34  BRA pressed1
    DW 0xd001
    ; 36  BRA next1
    DW 0xd001

pressed1:
    ; 38  BSF 0x20,1
    DW 0x8220

next1:
    ; 40  BTFSS 0xf82,2
    DW 0xa482
    ; 42  BRA pressed2
    DW 0xd001
    ; 44  BRA next2
    DW 0xd001

pressed2:
    ; 46  BSF 0x20,2
    DW 0x8420

next2:
    ; 48  BTFSS 0xf84,2
    DW 0xa484
    ; 50  BRA pressed3
    DW 0xd001
    ; 52  BRA next3
    DW 0xd001

pressed3:
    ; 54  BSF 0x20,3
    DW 0x8620

next3:
    ; 56  MOVF result,W
    DW 0x5020
    ; 58  MOVWF LATB
    DW 0x6e8a
    ; 60  BRA loop
    DW 0xd7ec
END
