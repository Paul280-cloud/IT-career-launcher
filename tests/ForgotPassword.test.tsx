import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const reset = vi.fn();
vi.mock("../src/lib/auth", async () => ({
  requestPasswordReset: (email: string) => reset(email),
  MIN_PASSWORD_LENGTH: 6,
  updatePassword: vi.fn(),
  signIn: vi.fn(),
}));

import { ForgotPasswordScreen } from "../src/screens/auth/ForgotPasswordScreen";
import { LogInScreen } from "../src/screens/auth/LogInScreen";

describe("forgot password", () => {
  it("is linked from the log in page", () => {
    render(<MemoryRouter><LogInScreen /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/forgot-password");
  });

  it("sends the reset email and shows a neutral confirmation", async () => {
    reset.mockResolvedValue(undefined);
    render(<MemoryRouter><ForgotPasswordScreen /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "me@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("If an account exists"));
    expect(reset).toHaveBeenCalledWith("me@example.com");
  });

  it("shows real failures such as rate limits", async () => {
    reset.mockRejectedValue(new Error("Email rate limit exceeded"));
    render(<MemoryRouter><ForgotPasswordScreen /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.co" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("rate limit"));
  });
});
