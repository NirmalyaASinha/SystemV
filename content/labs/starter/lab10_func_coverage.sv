// SystemV Lab 10 (Starter) — Module 7: Functional Coverage, Transition Bins & Cross Closure
module tb_func_coverage;
  logic clk = 0, rst_n = 1;
  logic [2:0] op;
  logic [1:0] wait_states;
  always #5 clk = ~clk;

  covergroup cg_apb @(posedge clk);
    option.per_instance = 1;
    cp_op: coverpoint op iff (rst_n) {
      bins add_sub = {3'd0, 3'd1};
      bins bitwise = {3'd2, 3'd3, 3'd4};
      bins shift   = {3'd5};
      ignore_bins unused = {3'd6, 3'd7};
    }
    // TODO 1: Add cp_wait (zero_wait=0, stalled=1..3) and cross cx_op_wait
  endgroup
  // TODO 2: Instantiate cg_apb with new() and drive a coverage-driven loop
endmodule
