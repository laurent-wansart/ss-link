@ A free program for the 3DS that saves the way a game does: when it starts it opens its save (and creates it if there is
@ none), reads the file "/main", adds one to the number in it and writes it back: "sessions: 1", "sessions: 2"...
.arm
.text
.equ DATA, 0x00102000
.macro call handle
    mov r0, \handle
    svc #0x32
.endm
_start:
    mrc p15, 0, r4, c13, c0, 3
    add r4, r4, #0x80
    ldr r7, =DATA

    adr r1, srv_name
    svc #0x2D                 @ ConnectToPort("srv:")
    mov r5, r1

    ldr r0, =0x00010002       @ srv:RegisterClient
    str r0, [r4]
    mov r0, #0x20
    str r0, [r4, #4]
    call r5

    ldr r0, =0x00050100       @ srv:GetServiceHandle("fs:USER")
    str r0, [r4]
    adr r1, fs_name
    ldr r2, [r1]
    str r2, [r4, #4]
    ldr r2, [r1, #4]
    str r2, [r4, #8]
    mov r0, #7
    str r0, [r4, #12]
    mov r0, #0
    str r0, [r4, #16]
    call r5
    ldr r6, [r4, #12]

    ldr r0, =0x08010002       @ fs:Initialize
    str r0, [r4]
    mov r0, #0x20
    str r0, [r4, #4]
    call r6

    bl open_save
    cmp r0, #0
    beq opened

    ldr r0, =0x080F0180       @ fs:FormatThisUserSaveData
    str r0, [r4]
    mov r0, #0x200
    str r0, [r4, #4]
    mov r0, #8
    str r0, [r4, #8]
    str r0, [r4, #12]
    mov r0, #11
    str r0, [r4, #16]
    str r0, [r4, #20]
    mov r0, #0
    str r0, [r4, #24]
    call r6
    bl open_save
opened:
    ldr r8, [r4, #8]          @ the save, which stays open
    ldr r9, [r4, #12]

    adr r1, text              @ what gets written if there is no "/main" yet
    add r2, r7, #0x40
    ldmia r1, {r0, r3, r10, r11}
    stmia r2, {r0, r3, r10, r11}

    mov r3, #1                @ read
    bl open_main
    cmp r0, #0
    bne write
    ldr r0, =0x080200C2       @ file:Read(0, 16)
    str r0, [r4]
    mov r0, #0
    str r0, [r4, #4]
    str r0, [r4, #8]
    mov r0, #16
    str r0, [r4, #12]
    ldr r0, =0x0000010C       @ (16 << 4) | 0xC
    str r0, [r4, #16]
    add r0, r7, #0x40
    str r0, [r4, #20]
    call r11
    bl close_main
write:
    ldrb r0, [r7, #0x4A]      @ the digit after "sessions: "
    add r0, r0, #1
    strb r0, [r7, #0x4A]
    mov r3, #6                @ write, create
    bl open_main
    str r0, [r7, #8]
    cmp r0, #0
    bne ready
    ldr r0, =0x08030102       @ file:Write(0, 16, flush)
    str r0, [r4]
    mov r0, #0
    str r0, [r4, #4]
    str r0, [r4, #8]
    mov r0, #16
    str r0, [r4, #12]
    mov r0, #1
    str r0, [r4, #16]
    ldr r0, =0x0000010A       @ (16 << 4) | 0xA
    str r0, [r4, #20]
    add r0, r7, #0x40
    str r0, [r4, #24]
    call r11
    bl close_main
ready:
    mov r0, #1
    str r0, [r7]
forever:
    ldr r0, =16000000
    mov r1, #0
    svc #0x0A                 @ SleepThread(16 ms)
    b forever

open_save:
    ldr r0, =0x080C00C2       @ fs:OpenArchive(SaveData, empty path)
    str r0, [r4]
    mov r0, #4
    str r0, [r4, #4]
    mov r0, #1
    str r0, [r4, #8]
    str r0, [r4, #12]
    ldr r0, =0x00004002       @ (1 << 14) | 2
    str r0, [r4, #16]
    adr r0, empty
    str r0, [r4, #20]
    call r6
    ldr r0, [r4, #4]
    bx lr

open_main:
    ldr r0, =0x080201C2       @ fs:OpenFile(save, "/main", r3)
    str r0, [r4]
    mov r0, #0
    str r0, [r4, #4]
    str r8, [r4, #8]
    str r9, [r4, #12]
    mov r0, #3
    str r0, [r4, #16]
    mov r0, #6
    str r0, [r4, #20]
    str r3, [r4, #24]
    mov r0, #0
    str r0, [r4, #28]
    ldr r0, =0x00018802       @ (6 << 14) | 0x802
    str r0, [r4, #32]
    adr r0, main_name
    str r0, [r4, #36]
    call r6
    ldr r0, [r4, #4]
    ldr r11, [r4, #12]
    bx lr

close_main:
    ldr r0, =0x08080000       @ file:Close
    str r0, [r4]
    call r11
    mov r0, r11
    svc #0x23                 @ CloseHandle
    bx lr

.align 2
srv_name:  .asciz "srv:"
.align 2
fs_name:   .asciz "fs:USER"
.align 2
main_name: .asciz "/main"
.align 2
empty:     .asciz ""
.align 2
text:      .ascii "sessions: 0     "
.ltorg
