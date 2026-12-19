// SystemV — Module 6 Starter Lab: Constrained Randomization & Distributions
module tb_constrained_rand;
  class alu_stim;
    rand  logic [7:0] a, b;
    randc logic [2:0] op;
    rand  int unsigned wait_cycles;

    constraint c_valid_op { op inside {[3'd0:3'd5]}; }
    constraint c_corners {
      a dist { 8'h00 := 20, 8'hFF := 20, [8'h01:8'hFE] :/ 60 };
      b dist { 8'h00 := 15, 8'hFF := 15, [8'h01:8'hFE] :/ 70 };
    }
    constraint c_wait_order {
      solve op before wait_cycles;
      wait_cycles inside {[0:3]};
    }
  endclass

  initial begin
    alu_stim stim = new();
    repeat (8) begin
      if (!stim.randomize()) $fatal(1, "Randomization failed!");
      $display("SEED_TXN op=%0d a=0x%02h b=0x%02h wait=%0d",
               stim.op, stim.a, stim.b, stim.wait_cycles);
    end
  end
endmodule
