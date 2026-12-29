// The plain address opens the home page, Melodylust's editorial at /home. The Listening Room used to live here, so a runway
// song link shared before the move still opens there. Whatever follows the address is carried along: password-reset and sign-in
// emails return here, with what they need after the "#".
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: ({ search }) => {
    throw redirect({ to: "runway" in search ? "/listening-room" : "/home", search: true, hash: true, replace: true });
  },
});
