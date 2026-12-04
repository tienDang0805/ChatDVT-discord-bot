import type { Prisma } from '@prisma/client';
import { prisma } from '../../database/prisma';

export const quizStatuses = ['active', 'completed', 'cancelled', 'interrupted'] as const;
export type QuizEndStatus = Exclude<typeof quizStatuses[number], 'active'>;

export const quizHistory = {
    start(run: Prisma.DiscordQuizRunCreateInput) {
        return prisma.discordQuizRun.create({ data: run });
    },
    publish(question: Prisma.DiscordQuizQuestionUncheckedCreateInput) {
        return prisma.discordQuizQuestion.create({ data: question });
    },
    answer(answer: Prisma.DiscordQuizAnswerUncheckedCreateInput) {
        return prisma.discordQuizAnswer.upsert({
            where: { questionId_userId: { questionId: answer.questionId, userId: answer.userId } },
            create: answer,
            update: {},
        });
    },
    reveal(questionId: string, revealedAt: Date) {
        return prisma.discordQuizQuestion.update({ where: { id: questionId }, data: { revealedAt } });
    },
    end(id: string, status: QuizEndStatus, endedAt: Date) {
        return prisma.discordQuizRun.updateMany({ where: { id, status: 'active' }, data: { status, endedAt } });
    },
};

export function interruptDiscordQuizRuns() {
    // The Discord bot runs in one process. Its in-memory rounds end on restart.
    return prisma.discordQuizRun.updateMany({ where: { status: 'active' }, data: { status: 'interrupted', endedAt: new Date() } });
}
