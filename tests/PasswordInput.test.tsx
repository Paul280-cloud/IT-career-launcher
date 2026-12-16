import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { PasswordInput } from "../src/components/PasswordInput";

function Harness() {
  const [v, setV] = useState("secret1");
  return (
    <div>
      <label htmlFor="pw">Password</label>
      <PasswordInput id="pw" value={v} onChange={setV} />
    </div>
  );
}

describe("PasswordInput", () => {
  it("hides the password by default and toggles with the eye button", () => {
    render(<Harness />);
    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(input).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Hide password" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(input).toHaveAttribute("type", "password");
  });

  it("does not submit the form when the eye button is clicked", () => {
    let submitted = false;
    render(
      <form onSubmit={(e) => { e.preventDefault(); submitted = true; }}>
        <PasswordInput id="pw" value="x" onChange={() => {}} />
      </form>
    );
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(submitted).toBe(false);
  });
});
