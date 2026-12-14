import { NextResponse } from "next/server";
import { HttpError } from "./auth";

export function fail(error: unknown) {
  if (error instanceof HttpError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}

export function bad(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}
