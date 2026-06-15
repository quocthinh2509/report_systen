const API_BASE_URL = process.env.API_BASE_URL || 'http://botftel-api-stag.fpt.net/bot-gateway-api/ip-project/v1';
const TOKEN_API_URL = process.env.TOKEN_API_URL || 'http://botftel-api.fpt.net/bot-gateway-api/get_token';

async function testFetch() {
  console.log('Testing Token API:', TOKEN_API_URL);
  try {
    const res = await fetch(TOKEN_API_URL, { method: 'POST', body: JSON.stringify({client_secret: 'HXS7yjvNPf5JH8N'}), headers: {'Content-Type': 'application/json'} });
    console.log('Token API Status:', res.status);
  } catch (err) {
    console.error('Token API Failed:', err.message, err.cause);
  }

  console.log('\nTesting Generate API:', API_BASE_URL + '/generate-questions');
  try {
    const res = await fetch(API_BASE_URL + '/generate-questions', { method: 'POST' });
    console.log('Generate API Status:', res.status);
  } catch (err) {
    console.error('Generate API Failed:', err.message, err.cause);
  }
}

testFetch();
