// SystemV Lab 05 (Golden Solution) — Module 3: APB3 4-Register Slave with 1-Cycle Read Wait
module apb3_reg_slave (apb3_if.slave bus);
  logic [31:0] regs [0:3];
  logic        valid_addr, rd_wait_done;
  assign valid_addr = (bus.paddr[15:4] == 12'd0);

  always_ff @(posedge bus.pclk or negedge bus.preset_n) begin
    if (!bus.preset_n) begin
      for (int i = 0; i < 4; i++) regs[i] <= '0;
      rd_wait_done <= 1'b0;
    end else begin
      if (bus.psel && bus.penable && !bus.pwrite && !rd_wait_done)
        rd_wait_done <= 1'b1;
      else
        rd_wait_done <= 1'b0;

      if (bus.psel && bus.penable && bus.pwrite && bus.pready && valid_addr)
        regs[bus.paddr[3:2]] <= bus.pwdata;
    end
  end

  assign bus.pready  = bus.pwrite ? 1'b1 : rd_wait_done;
  assign bus.pslverr = bus.psel && bus.penable && bus.pready && !valid_addr;
  assign bus.prdata  = (bus.psel && !bus.pwrite && valid_addr) ? regs[bus.paddr[3:2]] : '0;
endmodule
