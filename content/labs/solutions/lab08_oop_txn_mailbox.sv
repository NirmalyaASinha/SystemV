// SystemV Lab 08 (Golden Solution) — Module 5: OOP Transactions, Deep Copy & Mailbox
module tb_oop_mailbox;
  class apb_txn;
    static int next_id = 0;
    int id;
    logic [15:0] addr;
    logic [31:0] data;
    bit write;
    function new(logic [15:0] a = 0, logic [31:0] d = 0, bit w = 1);
      id = ++next_id; addr = a; data = d; write = w;
    endfunction
    virtual function apb_txn copy();
      copy = new(this.addr, this.data, this.write);
    endfunction
    virtual function void display(string tag = "TXN");
      $display("[%s #%0d] %s addr=0x%04h data=0x%08h", tag, id, write ? "WR" : "RD", addr, data);
    endfunction
  endclass

  class err_txn extends apb_txn;
    string reason = "PSLVERR_INJECT";
    virtual function void display(string tag = "ERR");
      $display("[%s #%0d] addr=0x%04h (%s)", tag, id, addr, reason);
    endfunction
  endclass

  mailbox #(apb_txn) gen2drv = new(4);
  semaphore          bus_lock = new(1);

  initial begin
    fork
      begin
        apb_txn tr;
        for (int i = 0; i < 4; i++) begin
          if (i == 3) begin err_txn et = new(); et.addr = 16'hFFFF; tr = et; end
          else        tr = new(16'h0000 + i * 4, 32'hCAFE_0000 + i, 1'b1);
          gen2drv.put(tr.copy());
        end
      end
      begin
        apb_txn rx;
        repeat (4) begin
          gen2drv.get(rx);
          bus_lock.get(1); rx.display("DRV"); bus_lock.put(1);
        end
      end
    join
    $display("OOP_MAILBOX_PASSED");
  end
endmodule
