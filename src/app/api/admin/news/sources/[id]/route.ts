import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { requireAdminPermission } from "@/lib/admin-auth";

function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return Boolean(origin && origin === request.nextUrl.origin);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdminPermission("manage_news");

    if (!isSameOrigin(request)) {
      return NextResponse.json(
        { success: false, message: "Invalid request origin." },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid news source ID." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { status } = body;

    if (!["active", "inactive"].includes(status)) {
      return NextResponse.json(
        { success: false, message: "Status must be active or inactive." },
        { status: 400 }
      );
    }

    const db = await getDatabase();

    const result = await db.collection("newsSources").updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          status,
          updatedAt: new Date(),
          lastUpdatedBy: {
            adminEmail: admin.email,
            name: admin.name,
            email: admin.email,
          },
        },
      }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { success: false, message: "News source not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `News source ${status === "active" ? "activated" : "deactivated"} successfully.`,
      source: {
        id,
        status,
      },
    });
  } catch (error) {
    console.error("Update news source error:", error);

    if (error instanceof Error && error.message === "ADMIN_UNAUTHORIZED") {
      return NextResponse.json(
        { success: false, message: "Administrator authentication required." },
        { status: 401 }
      );
    }

    if (error instanceof Error && error.message === "ADMIN_FORBIDDEN") {
      return NextResponse.json(
        { success: false, message: "You do not have permission to perform this action." },
        { status: 403 }
      );
    }

    console.error("Update news source error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to update news source." },
      { status: 500 }
    );
  }
}