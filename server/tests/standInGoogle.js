// A small stand-in for Google, so the tests can sign in without the internet or a real account.
import { createServer } from "node:http";

const PORT = 5085;
const ADDRESS = `http://127.0.0.1:${PORT}`;
const CLIENT_SECRET = "test-client-secret";

/** Tells the class server to use the stand-in, with a made-up key. */
export const standInGoogleArguments = [
  "--Google:ClientId", "test-client",
  "--Google:ClientSecret", CLIENT_SECRET,
  "--Google:AuthorizationEndpoint", `${ADDRESS}/sign-in`,
  "--Google:TokenEndpoint", `${ADDRESS}/token`,
  "--Google:UserInformationEndpoint", `${ADDRESS}/user`,
];

/** Starts the stand-in. Set its googleId to choose who signs in, or to null for someone who presses Cancel. */
export async function startStandInGoogle() {
  const standIn = { googleId: "1001", signInAddress: null, close: () => server.close() };
  const server = createServer(async (request, response) => {
    const address = new URL(request.url, ADDRESS);

    if (address.pathname === "/sign-in") {
      standIn.signInAddress = address;
      response.writeHead(302, { Location: getReturnAddress(address, standIn.googleId) }).end();
      return;
    }

    if (address.pathname === "/token") {
      const form = new URLSearchParams(await readBody(request));
      if (form.get("client_secret") !== CLIENT_SECRET) {
        sendJson(response, 401, { error: "invalid_client" });
        return;
      }
      sendJson(response, 200, { access_token: form.get("code"), token_type: "Bearer" });
      return;
    }

    // Real Google leaves out the name and email here, because the server doesn't ask for them.
    // The stand-in sends them anyway, to test that the server ignores them.
    const googleId = request.headers.authorization.replace("Bearer code-for-", "");
    sendJson(response, 200, { sub: googleId, name: "Made-up Name", email: "made-up@example.com" });
  });

  await new Promise((resolve) => {
    server.listen(PORT, "127.0.0.1", resolve);
  });
  return standIn;
}

function getReturnAddress(signInAddress, googleId) {
  const returnAddress = new URL(signInAddress.searchParams.get("redirect_uri"));
  returnAddress.searchParams.set("state", signInAddress.searchParams.get("state"));
  if (googleId === null) {
    returnAddress.searchParams.set("error", "access_denied");
  } else {
    returnAddress.searchParams.set("code", `code-for-${googleId}`);
  }
  return returnAddress.href;
}

async function readBody(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
  }
  return body;
}

function sendJson(response, statusCode, content) {
  response.writeHead(statusCode, { "Content-Type": "application/json" }).end(JSON.stringify(content));
}
