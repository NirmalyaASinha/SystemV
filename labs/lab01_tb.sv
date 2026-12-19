// SystemV — Self-Checking Testbench for lab01_always_comb_alu.sv
// Note: Verilator simulates 2-state by default; use Icarus -g2012 or 4-state sim for X/Z checks.
`timescale 1ns/1ps

module tb_alu_8bit;
  import alu_pkg::*;

  logic [7:0] a, b, y;
  alu_op_e    op;
  logic       carry, zero;
  int         errors = 0;

  alu_8bit dut (.*);

  task automatic check(
    input logic [7:0] ta, tb,
    input alu_op_e    top,
    input logic [7:0] exp_y,
    input logic       exp_c
  );
    a = ta; b = tb; op = top;
    #5;
    if (y !== exp_y || carry !== exp_c || zero !== (exp_y == 8'h00)) begin
      $display("FAIL op=%s a=%h b=%h -> y=%h(exp %h) c=%b(exp %b) z=%b",
               op.name(), a, b, y, exp_y, carry, exp_c, zero);
      errors++;
    end else begin
      $display("PASS op=%s a=%h b=%h -> y=%h c=%b z=%b",
               op.name(), a, b, y, carry, zero);
    end
  endtask

  initial begin
    $dumpfile("wave.fst");
    $dumpvars(0, tb_alu_8bit);
    check(8'h14, 8'h0C, ALU_ADD, 8'h20, 1'b0);
    check(8'hFF, 8'h02, ALU_ADD, 8'h01, 1'b1);
    check(8'h30, 8'h30, ALU_SUB, 8'h00, 1'b0);
    check(8'h05, 8'h10, ALU_SUB, 8'hF5, 1'b1); // Underflow borrow check
    check(8'hAA, 8'h0F, ALU_AND, 8'h0A, 1'b0);
    check(8'hA0, 8'h05, ALU_OR,  8'hA5, 1'b0);
    check(8'h03, 8'h02, ALU_SLL, 8'h0C, 1'b0);

    if (errors == 0) $display("ALL_TESTS_PASSED");
    else             $fatal(1, "FAILED with %0d errors", errors);
    $finish;
  end
endmodule
