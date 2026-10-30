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
    ; 12  MOVLW 0xc0
    DW 0x0ec0
    ; 14  MOVWF 0xf94,ACCESS
    DW 0x6e94
    ; 16  MOVLW 0x81
    DW 0x0e81
    ; 18  MOVWF 0xfaf,ACCESS
    DW 0x6eaf
    ; 20  MOVLW 0x24
    DW 0x0e24
    ; 22  MOVWF 0xfac,ACCESS
    DW 0x6eac
    ; 24  MOVLW 0x90
    DW 0x0e90
    ; 26  MOVWF 0xfab,ACCESS
    DW 0x6eab
    ; 28  
    DW 0x0e50
    ; 30  CALL tx
    DW 0xec65
    ; 32  
    DW 0xf000
    ; 34  
    DW 0x0e49
    ; 36  CALL tx
    DW 0xec65
    ; 38  
    DW 0xf000
    ; 40  
    DW 0x0e43
    ; 42  CALL tx
    DW 0xec65
    ; 44  
    DW 0xf000
    ; 46  
    DW 0x0e31
    ; 48  CALL tx
    DW 0xec65
    ; 50  
    DW 0xf000
    ; 52  
    DW 0x0e38
    ; 54  CALL tx
    DW 0xec65
    ; 56  
    DW 0xf000
    ; 58  
    DW 0x0e46
    ; 60  CALL tx
    DW 0xec65
    ; 62  
    DW 0xf000
    ; 64  
    DW 0x0e34
    ; 66  CALL tx
    DW 0xec65
    ; 68  
    DW 0xf000
    ; 70  
    DW 0x0e35
    ; 72  CALL tx
    DW 0xec65
    ; 74  
    DW 0xf000
    ; 76  
    DW 0x0e35
    ; 78  CALL tx
    DW 0xec65
    ; 80  
    DW 0xf000
    ; 82  
    DW 0x0e30
    ; 84  CALL tx
    DW 0xec65
    ; 86  
    DW 0xf000
    ; 88  
    DW 0x0e20
    ; 90  CALL tx
    DW 0xec65
    ; 92  
    DW 0xf000
    ; 94  
    DW 0x0e48
    ; 96  CALL tx
    DW 0xec65
    ; 98  
    DW 0xf000
    ; 100  
    DW 0x0e45
    ; 102  CALL tx
    DW 0xec65
    ; 104  
    DW 0xf000
    ; 106  
    DW 0x0e58
    ; 108  CALL tx
    DW 0xec65
    ; 110  
    DW 0xf000
    ; 112  
    DW 0x0e20
    ; 114  CALL tx
    DW 0xec65
    ; 116  
    DW 0xf000
    ; 118  
    DW 0x0e55
    ; 120  CALL tx
    DW 0xec65
    ; 122  
    DW 0xf000
    ; 124  
    DW 0x0e41
    ; 126  CALL tx
    DW 0xec65
    ; 128  
    DW 0xf000
    ; 130  
    DW 0x0e52
    ; 132  CALL tx
    DW 0xec65
    ; 134  
    DW 0xf000
    ; 136  
    DW 0x0e54
    ; 138  CALL tx
    DW 0xec65
    ; 140  
    DW 0xf000
    ; 142  
    DW 0x0e20
    ; 144  CALL tx
    DW 0xec65
    ; 146  
    DW 0xf000
    ; 148  
    DW 0x0e72
    ; 150  CALL tx
    DW 0xec65
    ; 152  
    DW 0xf000
    ; 154  
    DW 0x0e65
    ; 156  CALL tx
    DW 0xec65
    ; 158  
    DW 0xf000
    ; 160  
    DW 0x0e61
    ; 162  CALL tx
    DW 0xec65
    ; 164  
    DW 0xf000
    ; 166  
    DW 0x0e64
    ; 168  CALL tx
    DW 0xec65
    ; 170  
    DW 0xf000
    ; 172  
    DW 0x0e79
    ; 174  CALL tx
    DW 0xec65
    ; 176  
    DW 0xf000
    ; 178  
    DW 0x0e0d
    ; 180  CALL tx
    DW 0xec65
    ; 182  
    DW 0xf000
    ; 184  
    DW 0x0e0a
    ; 186  CALL tx
    DW 0xec65
    ; 188  
    DW 0xf000

echo:
    ; 190  BTFSS 0xf9e,5
    DW 0xaa9e
    ; 192  BRA echo
    DW 0xd7fe
    ; 194  
    DW 0x50ae
    ; 196  CALL tx
    DW 0xec65
    ; 198  
    DW 0xf000
    ; 200  BRA echo
    DW 0xd7fa

tx:
    ; 202  BTFSS 0xf9e,4
    DW 0xa89e
    ; 204  BRA tx
    DW 0xd7fe
    ; 206  
    DW 0x6ead
    ; 208  
    DW 0x0012
END
