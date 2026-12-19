// SystemV Lab 01 (Golden Solution) — Module 1: 4-State Types, Package, Enum & Packed Flags
package alu_pkg;
  typedef enum logic [2:0] {
    ALU_ADD = 3'b000, ALU_SUB = 3'b001, ALU_AND = 3'b010,
    ALU_OR  = 3'b011, ALU_XOR = 3'b100, ALU_SLL = 3'b101,
    ALU_SRL = 3'b110, ALU_NOR = 3'b111
  } alu_op_e;

  typedef struct packed {
    logic carry_borrow;
    logic zero;
    logic overflow;
  } alu_flags_t;
endpackage

module alu_8bit import alu_pkg::*; (
  input  logic [7:0] a, b,
  input  alu_op_e    op,
  output logic [7:0] y,
  output alu_flags_t flags
);
  logic [8:0] wide_res;
  always_comb begin
    wide_res = '0;
    y        = '0;
    flags    = '0;
    case (op)
      ALU_ADD: begin
        wide_res           = {1'b0, a} + {1'b0, b};
        y                  = wide_res[7:0];
        flags.carry_borrow = wide_res[8];
        flags.overflow     = (~(a[7] ^ b[7])) & (a[7] ^ y[7]);
      end
      ALU_SUB: begin
        wide_res           = {1'b0, a} - {1'b0, b};
        y                  = wide_res[7:0];
        flags.carry_borrow = wide_res[8];
        flags.overflow     = (a[7] ^ b[7]) & (a[7] ^ y[7]);
      end
      ALU_AND: y = a & b;
      ALU_OR:  y = a | b;
      ALU_XOR: y = a ^ b;
      ALU_SLL: y = a << b[2:0];
      ALU_SRL: y = a >> b[2:0];
      ALU_NOR: y = ~(a | b);
      default: y = '0;
    endcase
    flags.zero = (y == '0);
  end
endmodule
