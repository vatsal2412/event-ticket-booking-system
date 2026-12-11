import bcrypt from 'bcrypt'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const email = process.env.ADMIN_EMAIL
  const password = process.env.ADMIN_PASSWORD
  if (!email || !password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required')
  }
  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters')
  }

  await prisma.user.upsert({
    where: { email: email.toLowerCase() },
    update: { role: 'ADMIN' },
    create: {
      name: 'Administrator',
      email: email.toLowerCase(),
      passwordHash: await bcrypt.hash(password, 12),
      role: 'ADMIN',
    },
  })
  console.log(`Seeded admin account: ${email.toLowerCase()}`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
