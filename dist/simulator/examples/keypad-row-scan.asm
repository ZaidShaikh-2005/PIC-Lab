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
    ; 12  MOVLW 0x1f
    DW 0x0e1f
    ; 14  MOVWF 0xf93,ACCESS
    DW 0x6e93
    ; 16  MOVLW 0xc0
    DW 0x0ec0
    ; 18  MOVWF 0xf8a,ACCESS
    DW 0x6e8a
    ; 20  CLRF 0xf95
    DW 0x6a95
    ; 22  CLRF 0xf94
    DW 0x6a94
    ; 24  CLRF 0xf92
    DW 0x6a92
    ; 26  MOVLW 0x0
    DW 0x0e00
    ; 28  MOVWF 0xff1,ACCESS
    DW 0x6ef1
    ; 30  BSF 0xf89,1
    DW 0x8289

scan:
    ; 32  CLRF 0x20
    DW 0x6a20
    ; 34  BTFSS 0xf81,1
    DW 0xa281
    ; 36  BSF 0x20,1
    DW 0x8220
    ; 38  BTFSS 0xf81,2
    DW 0xa481
    ; 40  BSF 0x20,0
    DW 0x8020
    ; 42  BTFSS 0xf81,3
    DW 0xa681
    ; 44  BSF 0x20,5
    DW 0x8a20
    ; 46  BTFSS 0xf81,4
    DW 0xa881
    ; 48  BSF 0x20,6
    DW 0x8c20
    ; 50  BSF 0x20,7
    DW 0x8e20
    ; 52  
    DW 0x5020
    ; 54  
    DW 0x6e8c
    ; 56  BRA scan
    DW 0xd7f3
END
