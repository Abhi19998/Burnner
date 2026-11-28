using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;

namespace STM8Burn;

public class DESEncypt
{
	public static string Encrypt(string Text)
	{
		return Encrypt(Text, "12345678");
	}

	public static string Encrypt(string Text, string Skey)
	{
		using DESCryptoServiceProvider dESCryptoServiceProvider = new DESCryptoServiceProvider();
		byte[] bytes = Encoding.UTF8.GetBytes(Text);
		dESCryptoServiceProvider.Key = Encoding.ASCII.GetBytes(Skey);
		dESCryptoServiceProvider.IV = Encoding.ASCII.GetBytes(Skey);
		MemoryStream memoryStream = new MemoryStream();
		using (CryptoStream cryptoStream = new CryptoStream(memoryStream, dESCryptoServiceProvider.CreateEncryptor(), CryptoStreamMode.Write))
		{
			cryptoStream.Write(bytes, 0, bytes.Length);
			cryptoStream.FlushFinalBlock();
			cryptoStream.Dispose();
		}
		string result = Convert.ToBase64String(memoryStream.ToArray());
		memoryStream.Dispose();
		return result;
	}
}
