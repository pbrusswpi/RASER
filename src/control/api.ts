const BASE = "https://q9iq2yw6ji.execute-api.us-east-1.amazonaws.com/prod";

export async function api<T = any>(route: string, payload?: object): 
Promise<T> {
    const res = await fetch(`${BASE}/${route}`, payload
        ?{method: "POST", headers: {"Content-Type": "application/json"}, 
body: JSON.stringify(payload)}
        :{method: "GET"});
    const out = await res.json();
    const body = JSON.parse(out.body);
    if (out.statusCode !== 200) throw new 
  Error(String(body.error).replace(/^Error: /, ""));
    return body as T;
}