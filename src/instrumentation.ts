export async function register() {
  if (process.env.API_MOCKING === "true") {
    const { server } = await import("./mocks/server");
    server.listen();
    console.log("[mock] MSW intercepting requests to API_URL");
  }
}
