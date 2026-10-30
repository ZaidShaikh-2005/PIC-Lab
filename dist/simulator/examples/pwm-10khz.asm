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
    ; 12  MOVLW 0xc3
    DW 0x0ec3
    ; 14  MOVWF 0xf94,ACCESS
    DW 0x6e94
    ; 16  MOVLW 0x7c
    DW 0x0e7c
    ; 18  MOVWF 0xfcb,ACCESS
    DW 0x6ecb
    ; 20  MOVLW 0x3e
    DW 0x0e3e
    ; 22  MOVWF 0xfbe,ACCESS
    DW 0x6ebe
    ; 24  MOVLW 0xc
    DW 0x0e0c
    ; 26  MOVWF 0xfbd,ACCESS
    DW 0x6ebd
    ; 28  MOVLW 0x5
    DW 0x0e05
    ; 30  MOVWF 0xfca,ACCESS
    DW 0x6eca

run:
    ; 32  BRA run
    DW 0xd7ff
END
