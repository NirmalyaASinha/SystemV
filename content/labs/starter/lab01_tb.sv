// SystemV Lab 01B (Starter) — Self-Checking ALU Testbench
`timescale 1ns/1ps
module tb_alu_8bit;
  import alu_pkg::*;
  logic [7:0] a, b, y;
  alu_op_e    op;
  alu_flags_t flags;
  int         errors = 0;

  alu_8bit dut (.*);

  task automatic check(input logic [7:0] ta, tb, input alu_op_e top, input logic [7:0] ey, input logic ec);
    a = ta; b = tb; op = top; #5;
    if (y !== ey || flags.carry_borrow !== ec || flags.zero !== (ey == '0)) begin
      $display("FAIL %s a=%h b=%h y=%h(exp %h)", op.name(), a, b, y, ey);
      errors++;
    end
  endtask

  initial begin
    $dumpfile("wave.fst"); $dumpvars(0, tb_alu_8bit);
    check(8'h14, 8'h0C, ALU_ADD, 8'h20, 1'b0);
    // TODO: Add ADD overflow (8'hFF + 8'h02), SUB underflow (8'h05 - 8'h10), and SRL/NOR vectors
    if (errors == 0) $display("ALL_TESTS_PASSED"); else $fatal(1, "%0d errors", errors);
    $finish;
  end
endmodule
