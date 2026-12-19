// SystemV — Module 1 & 2 Starter Lab (Runnable on Verilator & Slang)
// Latch-free 8-bit ALU using typedef enum, packed flags, and always_comb.
package alu_pkg;
  typedef enum logic [2:0] {
    ALU_ADD = 3'b000,
    ALU_SUB = 3'b001,
    ALU_AND = 3'b010,
    ALU_OR  = 3'b011,
    ALU_XOR = 3'b100,
    ALU_SLL = 3'b101
  } alu_op_e;

  typedef struct packed {
    logic carry_borrow; // Carry-out on ADD, borrow (a < b) on SUB
    logic zero;         // High when y == 8'h00
  } alu_flags_t;
endpackage

module alu_8bit
  import alu_pkg::*;
(
  input  logic [7:0] a,
  input  logic [7:0] b,
  input  alu_op_e    op,
  output logic [7:0] y,
  output logic       carry,
  output logic       zero
);
  logic [8:0] wide_res;

  always_comb begin
    // Safe defaults at top guarantee zero inferred latches
    wide_res = 9'd0;
    y        = 8'h00;
    carry    = 1'b0;

    case (op)
      ALU_ADD: begin
        wide_res = {1'b0, a} + {1'b0, b};
        y        = wide_res[7:0];
        carry    = wide_res[8];
      end
      ALU_SUB: begin
        wide_res = {1'b0, a} - {1'b0, b};
        y        = wide_res[7:0];
        carry    = wide_res[8]; // Borrow flag (1 when a < b)
      end
      ALU_AND: y = a & b;
      ALU_OR:  y = a | b;
      ALU_XOR: y = a ^ b;
      ALU_SLL: y = a << b[2:0];
      default: y = 8'h00;
    endcase

    zero = (y == 8'h00);
  end
endmodule
