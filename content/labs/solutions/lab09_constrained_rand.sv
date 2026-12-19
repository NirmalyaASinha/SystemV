// SystemV Lab 09 (Golden Solution) — Module 6: Constrained Randomization
module tb_constrained_rand;
  class alu_stim;
    rand  logic [7:0] a, b;
    randc logic [2:0] op;
    rand  int unsigned wait_cycles;
    byte  checksum;

    constraint c_op      { op inside {[3'd0:3'd5]}; }
    constraint c_corners { a dist { 8'h00 := 20, 8'hFF := 20, [8'h01:8'hFE] :/ 60 }; }
    constraint c_wait    { solve op before wait_cycles; soft wait_cycles inside {[0:2]}; }

    function void post_randomize();
      checksum = a ^ b;
    endfunction
  endclass

  initial begin
    alu_stim s = new();
    s.srandom(4209);
    repeat (6) begin
      if (!s.randomize()) $fatal(1, "Randomize failed");
      $display("op=%0d a=%h b=%h wait=%0d chk=%h", s.op, s.a, s.b, s.wait_cycles, s.checksum);
    end
    if (!s.randomize() with { wait_cycles == 3; }) $fatal(1, "Soft override failed");
    $display("SOFT_OVERRIDE wait=%0d", s.wait_cycles);
  end
endmodule
