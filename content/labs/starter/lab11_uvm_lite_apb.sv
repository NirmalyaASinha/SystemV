// SystemV Lab 11 (Starter) — Module 8: UVM-Lite Agent, Sequence, Scoreboard & Factory Override
package apb_uvm_pkg;
  import uvm_pkg::*;
  `include "uvm_macros.svh"

  class apb_seq_item extends uvm_sequence_item;
    rand logic [15:0] paddr;
    rand logic [31:0] pwdata;
    logic      [31:0] prdata;
    rand bit          pwrite;
    `uvm_object_utils(apb_seq_item)
    function new(string name = "apb_seq_item"); super.new(name); endfunction
  endclass

  // TODO 1: Complete apb_scoreboard with uvm_analysis_imp and ref_mem associative array
  // TODO 2: Complete apb_agent using type_id::create() in build_phase
  // TODO 3: Complete apb_test::run_phase with raise_objection / drop_objection
endpackage
