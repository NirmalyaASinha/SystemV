// SystemV Lab 02 (Starter) — Module 2: 2-Always APB3 Controller FSM & Priority Arbiter
module apb_ctrl_fsm (
  input  logic       clk, rst_n, req, pready,
  output logic       psel, penable, busy
);
  typedef enum logic [1:0] { ST_IDLE, ST_SETUP, ST_ACCESS } state_e;
  state_e state, next_state;

  // TODO 1: Fix blocking '=' inside always_ff to non-blocking '<='
  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) state = ST_IDLE;
    else        state = next_state;
  end

  // TODO 2: Eliminate inferred latches on next_state, psel, penable, and busy
  always_comb begin
    case (state)
      ST_IDLE:   if (req) begin next_state = ST_SETUP; busy = 1'b0; end
      ST_SETUP:  begin psel = 1'b1; next_state = ST_ACCESS; busy = 1'b1; end
      ST_ACCESS: begin psel = 1'b1; penable = 1'b1; if (pready) next_state = ST_IDLE; end
    endcase
  end
endmodule
