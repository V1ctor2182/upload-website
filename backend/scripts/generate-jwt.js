const jwt = require('jsonwebtoken');

// Configuration
const userId = process.argv[2] || 'PASTE_USER_ID_HERE';
const secret = process.env.JWT_SECRET || 'test-jwt-secret-key-change-in-production';
const expiresIn = '7d';

if (userId === 'PASTE_USER_ID_HERE') {
  console.error('\n❌ Error: Please provide a user ID');
  console.log('\nUsage:');
  console.log('  node scripts/generate-jwt.js <user-id>\n');
  console.log('Example:');
  console.log('  node scripts/generate-jwt.js a1b2c3d4-e5f6-7890-abcd-ef1234567890\n');
  process.exit(1);
}

try {
  const token = jwt.sign({ userId }, secret, { expiresIn });

  console.log('\n✅ JWT Token generated successfully!\n');
  console.log('User ID:', userId);
  console.log('Expires In:', expiresIn);
  console.log('\nToken:');
  console.log(token);
  console.log('\nUse this token in your Authorization header:');
  console.log(`Authorization: Bearer ${token}\n`);
} catch (error) {
  console.error('❌ Error generating token:', error.message);
  process.exit(1);
}
