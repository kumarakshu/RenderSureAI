import { NextRequest, NextResponse } from "next/server";
import { jsonErrorResponse } from "@/lib/errors";
import { requireAuthenticatedUser } from "@/lib/auth/server-auth";
import { CompanyService } from "@/services/companies/company.service";
import { updateCompanySettingsSchema } from "@/validators/phase3";

export async function GET() {
  try {
    const actor = await requireAuthenticatedUser();
    const company = await CompanyService.getCompanyDetails(actor);
    return NextResponse.json({ company });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireAuthenticatedUser();
    const body = await req.json();
    const parsed = updateCompanySettingsSchema.parse(body);
    const company = await CompanyService.updatePermittedSettings(actor, parsed);
    return NextResponse.json({ company });
  } catch (error) {
    return jsonErrorResponse(error);
  }
}
