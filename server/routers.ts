import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";
import { z } from "zod";
import { storagePutPublic } from "./storage";
import {
  getBusinessBySlug,
  getFeaturedBusinesses,
  insertBusiness,
  insertVote,
  listApprovedBusinesses,
  listPendingBusinesses,
  reviewBusiness,
} from "./db";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import { systemRouter } from "./_core/systemRouter";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";

const categories = ["خوراک و نوشیدنی", "خدمات", "فروشگاهی", "سلامت و زیبایی", "آموزش", "فناوری", "خانه و ساختمان", "سایر"] as const;
const dataUrlPattern = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;

function toPublicImage(dataUrl: string) {
  const match = dataUrl.match(dataUrlPattern);
  if (!match) throw new TRPCError({ code: "BAD_REQUEST", message: "فرمت تصویر باید PNG، JPG یا WebP باشد." });
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length > 6 * 1024 * 1024) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "حجم تصویر باید کمتر از ۶ مگابایت باشد." });
  }
  return { buffer, contentType: match[1] };
}

const submissionInput = z.object({
  name: z.string().trim().min(2, "نام کسب‌وکار را وارد کنید.").max(180),
  category: z.enum(categories),
  phone: z.string().trim().min(5, "شماره تماس را وارد کنید.").max(40),
  address: z.string().trim().min(5, "آدرس را وارد کنید.").max(1000),
  description: z.string().trim().max(1200).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  imageDataUrl: z.string().min(100).max(9_000_000),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  home: router({
    featured: publicProcedure.query(() => getFeaturedBusinesses()),
  }),

  business: router({
    categories: publicProcedure.query(() => [...categories]),
    list: publicProcedure.input(z.object({ search: z.string().trim().max(80).optional(), category: z.string().max(120).optional() }).optional()).query(({ input }) =>
      listApprovedBusinesses(input?.search, input?.category)
    ),
    bySlug: publicProcedure.input(z.object({ slug: z.string().min(1).max(180) })).query(async ({ input }) => {
      const business = await getBusinessBySlug(input.slug);
      if (!business) throw new TRPCError({ code: "NOT_FOUND", message: "این کسب‌وکار پیدا نشد." });
      return business;
    }),
    submit: publicProcedure.input(submissionInput).mutation(async ({ input }) => {
      const { buffer, contentType } = toPublicImage(input.imageDataUrl);
      let uploaded: { key: string; url: string };
      try {
        uploaded = await storagePutPublic(`businesses/${nanoid(12)}.png`, buffer, contentType);
      } catch (error) {
        console.error("[Business] Image upload failed", error);
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "بارگذاری تصویر انجام نشد؛ دوباره تلاش کنید." });
      }
      const slug = `b-${nanoid(10)}`;
      await insertBusiness({
        slug,
        name: input.name,
        category: input.category,
        phone: input.phone,
        address: input.address,
        description: input.description || null,
        latitude: input.latitude,
        longitude: input.longitude,
        imageUrl: uploaded.url,
        imageKey: uploaded.key,
        status: "pending",
      });
      return { slug, message: "ارسال شما برای بررسی ثبت شد." };
    }),
  }),

  vote: router({
    cast: publicProcedure.input(z.object({ businessId: z.number().int().positive(), voterHash: z.string().min(20).max(128), value: z.enum(["positive", "negative"]) })).mutation(async ({ input }) => {
      try {
        return await insertVote(input.businessId, input.voterHash, input.value);
      } catch (error) {
        if (error instanceof Error && error.message === "ALREADY_VOTED") {
          throw new TRPCError({ code: "CONFLICT", message: "در این دوره قبلاً به این کسب‌وکار رأی داده‌اید." });
        }
        if (error instanceof Error && error.message === "BUSINESS_NOT_FOUND") {
          throw new TRPCError({ code: "NOT_FOUND", message: "این کسب‌وکار دیگر در دسترس نیست." });
        }
        throw error;
      }
    }),
  }),

  admin: router({
    pending: adminProcedure.query(() => listPendingBusinesses()),
    review: adminProcedure.input(z.object({ id: z.number().int().positive(), status: z.enum(["approved", "rejected"]), rejectionReason: z.string().trim().max(500).optional() })).mutation(async ({ input }) => {
      if (input.status === "rejected" && !input.rejectionReason) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "برای رد کردن، دلیل کوتاهی بنویسید." });
      }
      await reviewBusiness(input.id, input.status, input.rejectionReason);
      return { success: true } as const;
    }),
  }),
});

export type AppRouter = typeof appRouter;
