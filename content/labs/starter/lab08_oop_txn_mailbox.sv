// SystemV Lab 08 (Starter) — Module 5: OOP Transactions, Deep Copy, Virtual & Mailbox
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
    // TODO 1: Add virtual function apb_txn copy() and virtual function void display(string tag)
  endclass

  // TODO 2: Extend err_txn from apb_txn overriding display(), and connect via mailbox #(apb_txn)
endmodule
