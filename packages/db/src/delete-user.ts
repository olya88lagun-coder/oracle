import { and, eq, inArray, isNull } from "drizzle-orm";
import { authIdentities, birthProfiles, lilaGames, purchases, reports, users } from "./schema";
import type { Database } from "./types";
import { isUuid } from "./uuid";

// Пользователь не удаляется, а помечается: на него ссылаются покупки, нужные для налогового учёта.
// Способы входа удаляются — тот же аккаунт VK сможет зарегистрироваться заново как новый пользователь
export async function deleteUserData(db: Database, userId: string): Promise<{ deleted: boolean }> {
  if (!isUuid(userId)) return { deleted: false };
  return db.transaction(async (tx) => {
    const [marked] = await tx
      .update(users)
      .set({ deletedAt: new Date() })
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .returning({ id: users.id });
    if (!marked) return { deleted: false };
    await tx.delete(birthProfiles).where(eq(birthProfiles.userId, userId));
    await tx.delete(authIdentities).where(eq(authIdentities.userId, userId));
    // Разборы удаляются; в покупках остаются сумма, статус, дата оплаты и номер платежа — они нужны для налогового учёта
    await tx.delete(reports).where(inArray(reports.purchaseId, tx.select({ id: purchases.id }).from(purchases).where(eq(purchases.userId, userId))));
    // Партии Лилы (намерения и записи) удаляются вместе с ходами
    await tx.delete(lilaGames).where(eq(lilaGames.userId, userId));
    await tx.update(purchases).set({ birthDate: null, natalInput: null, natalSource: null, inputKey: null, receiptEmail: null }).where(eq(purchases.userId, userId));
    return { deleted: true };
  });
}
