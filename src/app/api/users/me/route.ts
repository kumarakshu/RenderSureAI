import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { UserService } from "@/services/users/user.service";
import { updateProfileSchema } from "@/validators/phase3";

export async function GET() {
  try {
    const actor = await requireAuthenticatedUser();
    const user = await UserService.getCurrentUser(actor);
    return NextResponse.json({ user });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireAuthenticatedUser();
    const body = await req.json();
    const parsed = updateProfileSchema.parse(body);
    const updated = await UserService.updateProfile(actor, parsed);
    return NextResponse.json({ user: updated });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
