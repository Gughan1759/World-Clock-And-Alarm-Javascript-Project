// Offsets and DST come from Intl, so no fixed-offset table is needed.
const CITIES = `Chennai|Asia/Kolkata
London|Europe/London
New York|America/New_York
Los Angeles|America/Los_Angeles
Chicago|America/Chicago
Toronto|America/Toronto
Mexico City|America/Mexico_City
São Paulo|America/Sao_Paulo
Buenos Aires|America/Argentina/Buenos_Aires
Reykjavik|Atlantic/Reykjavik
Paris|Europe/Paris
Berlin|Europe/Berlin
Moscow|Europe/Moscow
Cairo|Africa/Cairo
Nairobi|Africa/Nairobi
Johannesburg|Africa/Johannesburg
Dubai|Asia/Dubai
Karachi|Asia/Karachi
Kathmandu|Asia/Kathmandu
Dhaka|Asia/Dhaka
Bangkok|Asia/Bangkok
Singapore|Asia/Singapore
Hong Kong|Asia/Hong_Kong
Tokyo|Asia/Tokyo
Seoul|Asia/Seoul
Sydney|Australia/Sydney
Auckland|Pacific/Auckland
Honolulu|Pacific/Honolulu`.split('\n').map(x => { const [name, tz] = x.split('|'); return { name, tz }; });
