import { NextResponse } from "next/server";

// Public account provisioning was removed. Configure the administrator through environment variables.
export async function POST() {
  return NextResponse.json(
    { message: "Public account creation is disabled. Configure the CMS administrator through environment variables." },
    { status: 410 }
  );
}
