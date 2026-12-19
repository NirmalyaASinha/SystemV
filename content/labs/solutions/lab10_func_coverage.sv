// SystemV Lab 10 (Golden Solution) — Module 7: Functional Coverage & Cross Closure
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
    cp_wait: coverpoint wait_states iff (rst_n) {
      bins zero_wait = {2'd0};
      bins stalled   = {[2'd1:2'd3]};
    }
    cx_op_wait: cross cp_op, cp_wait;
  endgroup

  cg_apb cov_inst = new();

  initial begin
    for (int o = 0; o < 6; o++) begin
      for (int w = 0; w < 2; w++) begin
        @(negedge clk);
        op = o[2:0]; wait_states = w[1:0];
      end
    end
    @(posedge clk);
    $display("FINAL_COVERAGE = %0.1f%%", cov_inst.get_inst_coverage());
    $finish;
  end
endmodule
