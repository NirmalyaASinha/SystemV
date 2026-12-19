// SystemV Lab 09 (Starter) — Module 6: Constrained Randomization, dist, soft & post_randomize
module tb_constrained_rand;
  class alu_stim;
    rand  logic [7:0] a, b;
    randc logic [2:0] op;
    rand  int unsigned wait_cycles;
    byte  checksum;

    constraint c_op { op inside {[3'd0:3'd5]}; }
    // TODO 1: Add dist constraint on `a` (20% 0x00, 20% 0xFF, 60% mid via :/)
    // TODO 2: Add soft wait_cycles <= 2 and solve op before wait_cycles
    // TODO 3: Compute checksum = a ^ b in post_randomize()
  endclass
endmodule
